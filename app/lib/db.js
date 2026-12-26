import Cloudflare from "cloudflare";
import { getD1Config } from "./d1-config.js";

let client;

export async function queryD1(sql, params = []) {
  try {
    const { accountId, databaseId, apiToken } = await getD1Config();
  client ??= new Cloudflare({ apiToken, timeout: 10_000, maxRetries: 1 });
    const page = await client.d1.database.query(databaseId, {
      account_id: accountId,
      sql,
      params: params.map(String),
    });
    const results = page.result;
    if (!results?.length || results.some((result) => result.success !== true)) {
      return [null, new Error("D1 query failed")];
    }
    return [results[0], null];
  } catch (error) {
    return [null, error];
  }
}
