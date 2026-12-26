# 🖌️ Drawing Board: AWS systems design with Terraform

A personal project to learn Terraform, build serverless workflows, and systems Design with AWS. 

## 🗺️ Overview

![Drawing Board system architecture](drawing-board.png)


## 🎯 Goals of this project

- Provision scalable cloud infrastructure using Terraform and Github Action
- Design secure systems using AWS IAM roles
- Design fault tolerant and monitorable systems using AWS Cloudwatch and SNS
- Build serverless workflows using AWS Lambda, SQS, and S3
- Reduce potential costs by creating a service that archives Cloudwatch Logs

## 🧰 Key skills used

- Terraform
- GitHub Actions
- AWS Lambda
- Amazon SQS and dead-letter queues
- AWS IAM
- Amazon CloudWatch and SNS
- Amazon S3
- Amazon EventBridge
- Express hosted on a native AWS Lambda Web Function

## 💭 Reflection / what I learned

One thing that really separates a person who is new to software engineering and someone with experience is not just making applications and systems, but also making them fault tolerant and secure as well. This project was initially just the sqs queue and database lamdba but I wanted to add some features that would make this system more fault tolerant and monitorable.

### SQS and Dead Letter queue
a pattern that I had but never used when I first made this project was the dead letter queue. In this update I handle this dead letter queue through a retry lambda triggered by a cloudwatch alarm. I orignally had this retry lambda run every 30 minutes but that would be uncessarily running it if it doesnt have anything in the queue, costing me more potential money. A cloudwatch alarm is a better fit because it only is triggered when there are actually messages in the DLQ

### Cloudwatch, SNS, and Archive Lambda
To make this app monitorable I added custom cloudwatch logs to the database lambda and a cloudwatch alarm to SNS when there are more then 5 failed request in a short span of time. Many indie developersdo not think about performance but when working on large scale applications and processes, it is a major concern. I decided that this is a small enough project to where just a simple cloudwatch alarm would do, another container for grafana would be uncessary for now. I do want to work on other larger projects next!

### ✨ Final thoughts
Making an application vs making it well are very different tasks. This project went from just some load balancing containers on a server to a secure, fault tolerant, and monitorable serverless workflow. The skills I gained from this will definietly help me in my Cloud Engieering journey.

## 🚀 Possible next steps

- add a container for Grafana and create dashboards for various custom metrics. use AWS Athena/Glue to get archived logs from s3
- add staged Lambda deployments


## Deployment

GitHub Actions installs dependencies and verifies the D1 persistence tests, then Terraform packages and deploys the frontend and Express API together as a native Node.js 26 Lambda Web Function. Terraform stores the code in a private, versioned S3 bucket, creates a revision, and directs the HTTPS endpoint to that revision. Deployment ends at `terraform apply`; no SSH, VPS, nginx, or Docker deployment is needed. The public HTTPS address is the `app_url` Terraform output.

For a local deployment, install dependencies in `app`, `triggers/database-lambda`, `triggers/dlq-retry-lambda`, and `triggers/archive-lambda` (use `npm ci --omit=dev` for the web app). Then run:

```sh
cd terraform
terraform init -backend-config=terraform-backend.hcl
terraform apply -var-file=prod.tfvars
terraform output -raw app_url
```

Terraform defaults to `us-west-2` and passes the nonsecret account ID, database ID, and `d1_token_parameter` from `terraform/prod.tfvars` to the two D1 clients. GitHub Actions uses OIDC to assume the deployment role and does not fetch the parameter.

Update the deployment role using `github-actions-iam-policy.json` before deploying: the policy includes the web execution role, Lambda Web Function management, Cloud Control operations, and deployment bucket access. This policy file does not automatically update the live GitHub Actions role.

The Express server binds to `AWS_LAMBDA_HTTP_ENDPOINT` in Lambda and `0.0.0.0:3000` locally. It uses standard HTTP directly; no Lambda handler or HTTP adapter is required. Code and configuration updates create a new revision before the endpoint switches traffic.

Use Node.js 26 for the web app and all trigger functions. For local web development, run `npm run dev` in `app`; it uses the built-in `node --env-file-if-exists=.env --watch index.js` command to restart when imported JavaScript changes. Refresh the browser to see HTML and CSS edits.

## D1 storage

D1 stores one `squares` row per occupied or edited tile. Tile coordinates `x` and `y` range from 0 to 9, and `color_blob` is a row-major array of 100 colors or nulls. `GET /api/squares` returns tile objects with `x`, `y`, and `colors`. Add `?x=3&y=4` to read a single tile. Writes queue cell edits with tile coordinates and local `col` and `row` indices. The database Lambda applies each tile's edits in a single SQL statement, and erasing sets the affected cells to null.

For a new database, execute `dbo/tables.sql`. For the former per-pixel `squares` table, pause app writes and process the old SQS jobs before applying `dbo/migrations/002-tile-blobs.sql`. The migration keeps the original rows in `squares_legacy` and uses the latest mark when multiple legacy coordinates map to one cell. Deploy the app and database Lambda together before reopening writes. Terraform expects the schema to exist and does not run D1 migrations.

Create a standard `SecureString` named `/nguyenbytes/gridsketching` in `us-west-2`, using the default `aws/ssm` key. Store only the plain scoped Cloudflare D1 API token as its value. Fill in the two nonsecret IDs in `terraform/prod.tfvars` before deploying. Both Lambdas fetch and decrypt the value on first D1 use and cache it for the lifetime of the execution environment. New environments pick up rotated credentials. The GitHub deployment role can read this specific path, but the workflow does not use that permission. For local execution, if `D1_TOKEN_PARAMETER` is unset, the app reads the three D1 fields directly from environment variables.

Run `node --test tests/d1.test.mjs` from the repository root after installing app and database Lambda dependencies. The tests use the real Cloudflare SDK with a simulated D1 HTTP API backed by in-memory SQLite; they do not contact a live database.
