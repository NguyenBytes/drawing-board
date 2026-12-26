variable "aws_region" {
  type    = string
  default = "us-west-2"
}

variable "project_name" {
  type    = string
  default = "drawing-board"
}

variable "d1_token_parameter" {
  description = "Name of the SecureString containing only the D1 API token."
  type        = string
  default     = "/nguyenbytes/gridsketching"
}

variable "cloudflare_account_id" {
  description = "Cloudflare account ID that owns the D1 database."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-fA-F]{32}$", var.cloudflare_account_id))
    error_message = "Set cloudflare_account_id to the 32-character Cloudflare account ID."
  }
}

variable "d1_database_id" {
  description = "UUID of the existing D1 database."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$", var.d1_database_id))
    error_message = "Set d1_database_id to the UUID of your Cloudflare D1 database."
  }
}
