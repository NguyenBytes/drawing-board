terraform {
  required_version = ">= 1.6.0"

  backend "s3" {}

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.5"
    }

    aws = {
      source  = "hashicorp/aws"
      version = ">= 6.75.0, < 7.0.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

data "aws_caller_identity" "current" {}

locals {
  environment = "prod"
  name_prefix = "${var.project_name}-${local.environment}"
  common_tags = {
    Environment = local.environment
    ManagedBy   = "terraform"
    Project     = var.project_name
  }
}

module "queue" {
  source = "./modules/sqs"

  name = "${local.name_prefix}-queue"
  tags = local.common_tags
}

module "worker" {
  source = "./modules/lambda"

  function_name      = "${local.name_prefix}-worker"
  source_file        = "${path.module}/../triggers/database-lambda/index.js"
  archive_excludes   = ["database-lambda.zip", "*.crt", ".env", ".env.*"]
  queue_arn          = module.queue.queue_arn
  enable_sqs_trigger = true
  batch_size         = 1

  environment_variables = {
    APP_ENV               = local.environment
    CLOUDFLARE_ACCOUNT_ID = var.cloudflare_account_id
    D1_DATABASE_ID        = var.d1_database_id
    D1_TOKEN_PARAMETER    = var.d1_token_parameter
    QUEUE_URL             = module.queue.queue_url
  }

  tags = local.common_tags
}

module "dlq_retry" {
  source = "./modules/dlq_retry_lambda"

  function_name               = "${local.name_prefix}-dlq-retry"
  source_dir                  = "${path.module}/../triggers/dlq-retry-lambda"
  archive_excludes            = ["dlq-retry-lambda.zip"]
  dlq_arn                     = module.queue.dlq_arn
  dlq_url                     = module.queue.dlq_url
  main_queue_arn              = module.queue.queue_arn
  main_queue_url              = module.queue.queue_url
  max_messages_per_invocation = 10
  tags                        = local.common_tags
}

module "archive" {
  source = "./modules/lambda"

  function_name    = "${local.name_prefix}-archive"
  source_file      = "${path.module}/../triggers/archive-lambda/index.js"
  archive_excludes = ["archive-lambda.zip"]
  memory_size      = 512
  timeout          = 300

  environment_variables = {
    SOURCE_LOG_GROUP_NAME = aws_cloudwatch_log_group.database_lambda.name
    ARCHIVE_BUCKET        = aws_s3_bucket.database_lambda_log_archive.id
    ARCHIVE_PREFIX        = "database-lambda"
  }

  tags = local.common_tags
}
