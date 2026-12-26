data "archive_file" "web" {
  type        = "zip"
  source_dir  = "${path.module}/../app"
  output_path = "${path.module}/web.zip"
  excludes    = [".env", ".env.*", "Dockerfile", "*.zip", "*.crt"]
}

resource "aws_s3_bucket" "web_code" {
  bucket = "${local.name_prefix}-web-code-${data.aws_caller_identity.current.account_id}-${var.aws_region}"
  tags   = local.common_tags
}

resource "aws_s3_bucket_public_access_block" "web_code" {
  bucket                  = aws_s3_bucket.web_code.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "web_code" {
  bucket = aws_s3_bucket.web_code.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "web_code" {
  bucket = aws_s3_bucket.web_code.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_object" "web_code" {
  bucket      = aws_s3_bucket.web_code.id
  key         = "web/${data.archive_file.web.output_sha256}.zip"
  source      = data.archive_file.web.output_path
  source_hash = data.archive_file.web.output_base64sha256

  depends_on = [aws_s3_bucket_versioning.web_code]
}

data "aws_iam_policy_document" "web_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "web" {
  name               = "${local.name_prefix}-web-role"
  assume_role_policy = data.aws_iam_policy_document.web_assume_role.json
  tags               = local.common_tags
}

resource "aws_iam_role_policy_attachment" "web_logs" {
  role       = aws_iam_role.web.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "web_sqs_send" {
  name = "${local.name_prefix}-web-sqs-send"
  role = aws_iam_role.web.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["sqs:SendMessage"]
      Resource = module.queue.queue_arn
    }]
  })
}

resource "aws_lambdaweb_function" "web" {
  function_name = "${local.name_prefix}-web"
  tags          = local.common_tags
}

resource "aws_s3_bucket_policy" "web_code" {
  bucket = aws_s3_bucket.web_code.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = ["s3:GetObject", "s3:GetObjectVersion"]
      Resource  = "${aws_s3_bucket.web_code.arn}/web/*"
      Condition = {
        ArnLike = { "aws:SourceArn" = "${aws_lambdaweb_function.web.arn}/revision/*" }
      }
    }]
  })
  depends_on = [aws_s3_bucket_public_access_block.web_code]
}

resource "aws_lambdaweb_function_revision" "web" {
  function_name = aws_lambdaweb_function.web.function_name

  build_config {
    runtime_config {
      runtime = "nodejs26.x"
    }
    code_config {
      s3_object {
        bucket     = aws_s3_object.web_code.bucket
        key        = aws_s3_object.web_code.key
        version_id = aws_s3_object.web_code.version_id
      }
    }
  }

  service_config {
    execution_role_arn = aws_iam_role.web.arn
    timeout_seconds    = 30
    environment_variables = {
      NODE_ENV              = "production"
      CLOUDFLARE_ACCOUNT_ID = var.cloudflare_account_id
      D1_DATABASE_ID        = var.d1_database_id
      D1_TOKEN_PARAMETER    = var.d1_token_parameter
      QUEUE_URL             = module.queue.queue_url
    }
  }

  lifecycle {
    create_before_destroy = true
  }

  depends_on = [aws_iam_role_policy_attachment.web_logs, aws_iam_role_policy.web_sqs_send, aws_s3_bucket_policy.web_code, aws_iam_role_policy.web_d1_config]
}

resource "aws_lambdaweb_function_endpoint" "web" {
  function_name        = aws_lambdaweb_function.web.function_name
  endpoint_name        = "prod"
  endpoint_type        = "HomeRegion"
  auth_type            = "ApplicationManaged"
  auto_deployment_mode = "Disabled"

  revision_weight {
    revision_id = aws_lambdaweb_function_revision.web.revision_id
    weight      = 100
  }
}
