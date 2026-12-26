output "aws_region" {
  description = "AWS region for this deployment."
  value       = var.aws_region
}

output "queue_name" {
  description = "Name of the SQS queue."
  value       = module.queue.queue_name
}

output "queue_url" {
  description = "Queue URL."
  value       = module.queue.queue_url
}

output "queue_arn" {
  description = "Queue ARN for IAM policy wiring and diagnostics."
  value       = module.queue.queue_arn
}

output "lambda_name" {
  description = "Lambda function name."
  value       = module.worker.function_name
}

output "dlq_retry_lambda_name" {
  description = "Name of the Lambda function that retries DLQ messages."
  value       = module.dlq_retry.function_name
}

output "app_url" {
  description = "Public HTTPS endpoint serving the drawing board and its API."
  value       = "https://${aws_lambdaweb_function_endpoint.web.domain_name}"
}
