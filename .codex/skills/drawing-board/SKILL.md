---
name: drawing-board
description: Use when working on the Drawing Board repo, especially for the Express app, database/DLQ/archive Lambdas, Terraform infrastructure, CloudWatch monitoring, S3 log archival, or the production GitHub Actions deploy flow.
---

# Drawing Board

Use this skill when editing or operating on this repository.

## Repo Layout

```text
app/
  db.js
  index.js
  sqs.js

triggers/database-lambda/
  index.js
  package.json

triggers/dlq-retry-lambda/
  index.js
  package.json

triggers/archive-lambda/
  index.js
  package.json

terraform/
  main.tf          # queue and database/DLQ/archive Lambda modules
  web.tf           # native Lambda Web Function, revision, endpoint, and code bucket
  archive.tf       # S3 archive bucket, archive Lambda access, EventBridge schedule
  monitoring.tf    # database Lambda log retention, alarm, SNS notification
  variables.tf
  outputs.tf
  dev.tfvars
  terraform-backend.hcl
  modules/
    lambda/
    dlq_retry_lambda/
    sqs/

.github/workflows/deploy.yml
github-actions-iam-policy.json
```

## Architecture

- The Express server queues drawing-coordinate work through `app/sqs.js`.
- The database worker at `triggers/database-lambda/index.js` consumes the SQS queue with batch size `1`, writes JSON colors and soft deletes to the SQLite `squares` table in Cloudflare D1, reports partial SQS failures, and emits Embedded Metric Format records under `DrawingBoard/DatabaseLambda`.
- Failed SQS messages go to the DLQ. `triggers/dlq-retry-lambda/index.js` moves DLQ messages back to the main queue when invoked.
- `monitoring.tf` alarms when the database Lambda emits at least five `RecordsFailed` values in one minute. The alarm publishes to SNS and invokes the DLQ retry Lambda.
- `triggers/archive-lambda/index.js` reads database Lambda CloudWatch log events aged 15–30 days, writes NDJSON to `/tmp`, and uploads it to the `drawingboard-prod-archive` S3 bucket.
- EventBridge invokes the archive Lambda every 15 days. The database Lambda log group has 30-day CloudWatch Logs retention.
- Terraform provisions the SQS queues, Lambda functions and roles, monitoring/SNS resources, EventBridge rule, archive bucket, and the native Lambda Web Function with a least-privilege execution role.

## Production Notes

- Production uses the S3 backend in `terraform/terraform-backend.hcl`; `terraform/main.tf` does not use a local backend.
- Production deploy runs through `.github/workflows/deploy.yml`.
- The workflow:
  1. assumes `github-actions-drawing-board` through OIDC
  2. supplies Cloudflare D1 configuration from GitHub secrets through `TF_VAR_*` environment variables
  3. installs dependencies for the web app, database, DLQ retry, and archive Lambdas
  4. runs Terraform init, validate, plan, and apply with generated production variables
  5. prints the native web endpoint from the `app_url` Terraform output
- `web.tf` packages the Express app into a private versioned S3 bucket and creates a native `aws_lambdaweb_function`, revision, and endpoint. The server binds to `AWS_LAMBDA_HTTP_ENDPOINT`; no HTTP adapter or Lambda handler is required.
- The shared `modules/lambda` module packages the directory containing `source_file`; dependencies must be installed in each Lambda directory before Terraform packages it.
- The archive Lambda receives `SOURCE_LOG_GROUP_NAME`, `ARCHIVE_BUCKET`, and `ARCHIVE_PREFIX` from Terraform.
- The existing database Lambda log group is adopted with an `import` block in `terraform/monitoring.tf`. Do not remove it until the resource is in Terraform state.
- `github-actions-iam-policy.json` is the source for deployment-role permissions, but does not update the live role itself. Apply policy changes to `github-actions-drawing-board` before deploying IAM-dependent Terraform changes.

## Database

- Both the app and database Lambda use the Cloudflare SDK to query D1 over HTTPS; MySQL and CA certificates are no longer used.
- `dbo/tables.sql` defines `squares`; `dbo/migrations/001-squares-coordinates.sql` adds the required unique `(x, y)` index to an existing table.
- `color_blob` stores JSON objects with a `color` property. Deletes set `date_deleted`, and upserts restore rows.
- D1 credentials currently pass through Terraform into Lambda environment variables and are stored in Terraform state.
- Run `node --test tests/d1.test.mjs` to verify SDK requests and SQL using in-memory SQLite.
- The application lives directly in `app/`; Docker Compose and the nested `server/` directory have been removed.

## Development Notes

- `dev.tfvars` exists, but the configured backend is production. Do not use it as an isolated dev deployment without first configuring separate state.

## App Environment

Server runtime expects:

- AWS credentials through the SDK default credential chain (execution role in Lambda)
- `AWS_REGION`
- `QUEUE_URL`
- `CLOUDFLARE_ACCOUNT_ID`
- `D1_DATABASE_ID`
- `CLOUDFLARE_API_TOKEN`

## Important Paths

- Express server: `app/`
- Database queue worker: `triggers/database-lambda/index.js`
- DLQ retry worker: `triggers/dlq-retry-lambda/index.js`
- CloudWatch log archiver: `triggers/archive-lambda/index.js`
- Core Terraform: `terraform/main.tf`
- Archive infrastructure: `terraform/archive.tf`
- Monitoring and log retention: `terraform/monitoring.tf`
- Production workflow: `.github/workflows/deploy.yml`
- Deployment-role policy source: `github-actions-iam-policy.json`
