data "aws_partition" "current" {}

data "aws_iam_policy_document" "d1_config" {
  statement {
    actions   = ["ssm:GetParameter"]
    resources = ["arn:${data.aws_partition.current.partition}:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter${var.d1_token_parameter}"]
  }
}

resource "aws_iam_role_policy" "web_d1_config" {
  name   = "${local.name_prefix}-d1-config"
  role   = aws_iam_role.web.name
  policy = data.aws_iam_policy_document.d1_config.json
}

resource "aws_iam_role_policy" "worker_d1_config" {
  name   = "${local.name_prefix}-d1-config"
  role   = module.worker.role_name
  policy = data.aws_iam_policy_document.d1_config.json
}
