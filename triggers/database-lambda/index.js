import Cloudflare from "cloudflare";
import { getD1Config } from "./d1-config.js";

let client;

async function queryD1(batch) {
  const { accountId, databaseId, apiToken } = await getD1Config();
  client ??= new Cloudflare({ apiToken, timeout: 10_000, maxRetries: 1 });
  const page = await client.d1.database.query(databaseId, {
    account_id: accountId,
    batch,
  });
  if (page.result?.length !== batch.length || page.result.some((result) => result.success !== true)) {
    throw new Error("D1 batch query failed");
  }
  return page.result;
}

const isIndex = (value) => Number.isInteger(value) && value >= 0 && value < 10;

async function writeCells(edits, deleting) {
  const patches = new Map();
  for (const { col, row, x, y, color } of edits) {
    const key = row * 10 + col;
    if (!patches.has(key)) patches.set(key, { col, row, patch: {} });
    patches.get(key).patch[`${x},${y}`] = deleting ? null : color;
  }

  // Apply patches to the current row in SQLite. Erasing an absent square is a no-op.
  const batch = Array.from(patches.values(), ({ col, row, patch }) => {
    const json = JSON.stringify(patch);
    if (deleting) {
      return {
        sql: `UPDATE squares SET color_blob = json_patch(color_blob, ?),
                date_updated = CURRENT_TIMESTAMP
              WHERE col = ? AND row = ?`,
        params: [json, String(col), String(row)],
      };
    }
    return {
      sql: `INSERT INTO squares (col, row, color_blob) VALUES (?, ?, ?)
            ON CONFLICT (col, row) DO UPDATE SET
              color_blob = json_patch(squares.color_blob, excluded.color_blob),
              date_updated = CURRENT_TIMESTAMP`,
      params: [String(col), String(row), json],
    };
  });
  await queryD1(batch);
  return edits.length;
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  };
}

function parseBody(body) {
  if (body == null || body === "") {
    return {};
  }

  return typeof body === "string" ? JSON.parse(body) : body;
}

async function handleHttpEvent(event) {
  const method =
    event.requestContext?.http?.method || event.httpMethod || event.method;

  if (method === "GET") {
    return jsonResponse(405, {
      error: "GET is not supported by this lambda",
    });
  }

  if (["POST", "PUT", "DELETE"].includes(method)) {
    const { data: edits } = parseBody(event.body);
    const deleting = method === "DELETE";
    if (!Array.isArray(edits) || edits.length < 1 || edits.length > 100 ||
      edits.some((edit) => !edit || ![edit.x, edit.y, edit.col, edit.row].every(isIndex) ||
        (!deleting && (typeof edit.color !== "string" || !/^#[0-9a-f]{6}$/i.test(edit.color))))) {
      return jsonResponse(400, { error: "Expected 1 to 100 valid cell edits" });
    }

    const count = await writeCells(edits, deleting);
    return jsonResponse(200, { success: true, count });
  }

  return jsonResponse(405, { error: "Method not allowed" });
}

function toQueuedRequest(message) {
  const payload = parseBody(message);

  return {
    method: payload.method,
    body: payload.body,
  };
}

function emitInvocationMetrics({
  invocationType,
  received,
  processed,
  failed,
  durationMs,
}) {
  console.log(
    JSON.stringify({
      _aws: {
        Timestamp: Date.now(),
        CloudWatchMetrics: [
          {
            Namespace: "DrawingBoard/DatabaseLambda",
            Dimensions: [["InvocationType"]],
            Metrics: [
              { Name: "Invocations", Unit: "Count" },
              { Name: "RecordsReceived", Unit: "Count" },
              { Name: "RecordsProcessed", Unit: "Count" },
              { Name: "RecordsFailed", Unit: "Count" },
              { Name: "InvocationDuration", Unit: "Milliseconds" },
            ],
          },
        ],
      },
      InvocationType: invocationType,
      Invocations: 1,
      RecordsReceived: received,
      RecordsProcessed: processed,
      RecordsFailed: failed,
      InvocationDuration: durationMs,
    }),
  );
}

export const handler = async (event) => {
  const startedAt = Date.now();
  const isSqsEvent = Array.isArray(event.Records) && event.Records.length > 0;
  const received = isSqsEvent ? event.Records.length : 1;
  let processed = 0;
  let failed = 0;

  try {
    if (isSqsEvent) {
      const batchItemFailures = [];

      for (const record of event.Records) {
        try {
          const result = await handleHttpEvent(toQueuedRequest(record.body));

          if (result.statusCode >= 400) {
            throw new Error(`Message handler returned ${result.statusCode}`);
          }
        } catch (error) {
          console.error(`Unable to process SQS message ${record.messageId}`, error);
          batchItemFailures.push({ itemIdentifier: record.messageId });
        }
      }

      failed = batchItemFailures.length;
      processed = received - failed;
      return { batchItemFailures };
    }

    const result = await handleHttpEvent(event);
    processed = result.statusCode < 400 ? 1 : 0;
    failed = result.statusCode >= 400 ? 1 : 0;
    return result;
  } catch (error) {
    console.error(error);
    failed = received;

    if (isSqsEvent) {
      throw error;
    }

    return jsonResponse(500, { error: "Database error" });
  } finally {
    emitInvocationMetrics({
      invocationType: isSqsEvent ? "SQS" : "Direct",
      received,
      processed,
      failed,
      durationMs: Date.now() - startedAt,
    });
  }
};
