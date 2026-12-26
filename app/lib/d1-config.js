import { GetParameterCommand, SSMClient } from "@aws-sdk/client-ssm";

let cachedConfig;

async function loadConfig() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const databaseId = process.env.D1_DATABASE_ID;
  const name = process.env.D1_TOKEN_PARAMETER;
  let apiToken = process.env.CLOUDFLARE_API_TOKEN;

  if (name) {
    const ssm = new SSMClient({});
    const { Parameter } = await ssm.send(new GetParameterCommand({
      Name: name,
      WithDecryption: true,
    }));
    apiToken = Parameter?.Value;
  }

  if (![accountId, databaseId, apiToken].every((value) => typeof value === "string" && value.trim())) {
    throw new Error("D1 configuration requires CLOUDFLARE_ACCOUNT_ID, D1_DATABASE_ID, and CLOUDFLARE_API_TOKEN");
  }
  return { accountId, databaseId, apiToken };
}

export function getD1Config() {
  cachedConfig ??= loadConfig().catch((error) => {
    cachedConfig = undefined;
    throw error;
  });
  return cachedConfig;
}
