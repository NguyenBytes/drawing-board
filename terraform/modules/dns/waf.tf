resource "aws_wafv2_web_acl" "site" {
  name  = "${var.name}-cloudfront"
  scope = "CLOUDFRONT"
  tags  = var.tags
  default_action {
    allow {}
  }

  dynamic "rule" {
    for_each = {
      AmazonIpReputation = { priority = 1, group = "AWSManagedRulesAmazonIpReputationList", metric = "ip-reputation" }
      KnownBadInputs     = { priority = 2, group = "AWSManagedRulesKnownBadInputsRuleSet", metric = "bad-inputs" }
      CommonRules        = { priority = 3, group = "AWSManagedRulesCommonRuleSet", metric = "common" }
    }
    content {
      name     = rule.key
      priority = rule.value.priority
      override_action {
        none {}
      }
      statement {
        managed_rule_group_statement {
          name        = rule.value.group
          vendor_name = "AWS"
        }
      }
      visibility_config {
        cloudwatch_metrics_enabled = true
        metric_name                = "${var.name}-${rule.value.metric}"
        sampled_requests_enabled   = false
      }
    }
  }

  rule {
    name     = "LimitRequestsPerIP"
    priority = 0
    action {
      block {}
    }
    statement {
      rate_based_statement {
        aggregate_key_type    = "IP"
        evaluation_window_sec = 300
        limit                 = 3000
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "${var.name}-rate-limit"
      sampled_requests_enabled   = false
    }
  }

  # CloudFront's write-enabled method set includes PATCH, which the app never uses.
  rule {
    name     = "BlockPatch"
    priority = 4
    action {
      block {}
    }
    statement {
      byte_match_statement {
        field_to_match {
          method {}
        }
        positional_constraint = "EXACTLY"
        search_string         = "PATCH"
        text_transformation {
          priority = 0
          type     = "NONE"
        }
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "${var.name}-blocked-patch"
      sampled_requests_enabled   = false
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "${var.name}-cloudfront"
    sampled_requests_enabled   = false
  }
}
