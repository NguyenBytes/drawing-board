terraform {
  required_providers {
    aws        = { source = "hashicorp/aws" }
    cloudflare = { source = "cloudflare/cloudflare" }
  }
}

variable "domain" { type = string }
variable "zone_id" { type = string }
variable "origin" { type = string }
variable "name" { type = string }
variable "tags" { type = map(string) }

locals {
  hosts = [var.domain, "www.${var.domain}"]
}

resource "aws_acm_certificate" "site" {
  domain_name               = var.domain
  subject_alternative_names = [local.hosts[1]]
  validation_method         = "DNS"
  tags                      = var.tags
  lifecycle {
    create_before_destroy = true
  }
}

resource "cloudflare_dns_record" "validation" {
  for_each = { for option in aws_acm_certificate.site.domain_validation_options : option.domain_name => option }
  zone_id  = var.zone_id
  name     = trimsuffix(each.value.resource_record_name, ".")
  type     = each.value.resource_record_type
  content  = trimsuffix(each.value.resource_record_value, ".")
  ttl      = 1
  proxied  = false
}

resource "aws_acm_certificate_validation" "site" {
  certificate_arn         = aws_acm_certificate.site.arn
  validation_record_fqdns = [for record in cloudflare_dns_record.validation : record.name]
}

resource "cloudflare_dns_record" "site" {
  depends_on = [aws_pricingplanmanager_subscription.site]

  for_each = toset(local.hosts)
  zone_id  = var.zone_id
  name     = each.value
  type     = "CNAME"
  content  = aws_cloudfront_distribution.site.domain_name
  ttl      = 1
  proxied  = false
}
