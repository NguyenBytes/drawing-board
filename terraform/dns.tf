provider "aws" {
  alias  = "edge"
  region = "us-east-1"
}

data "cloudflare_zone" "site" {
  filter = {
    account = { id = var.cloudflare_account_id }
    name    = "gridsketching.com"
  }
}

module "dns" {
  source = "./modules/dns"
  providers = {
    aws        = aws.edge
    cloudflare = cloudflare
  }
  domain  = data.cloudflare_zone.site.name
  zone_id = data.cloudflare_zone.site.id
  origin  = aws_lambdaweb_function_endpoint.web.domain_name
  name    = local.name_prefix
  tags    = local.common_tags
}

provider "cloudflare" {}
