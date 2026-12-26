import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

// Run the real Cloudflare SDK and SQL against SQLite, without contacting D1.
test("D1 squares persistence and Lambda retries", async (t) => {
  const database = new DatabaseSync(":memory:");
  database.exec(readFileSync(new URL("../dbo/tables.sql", import.meta.url), "utf8"));
  const originalFetch = globalThis.fetch;
  const originalEnvironment = { ...process.env };
  Object.assign(process.env, {
    CLOUDFLARE_ACCOUNT_ID: "test-account",
    D1_DATABASE_ID: "test-database",
    CLOUDFLARE_API_TOKEN: "test-token",
  });
  let failQuery = false;
  const batchSizes = [];
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    assert.equal(request.url, "https://api.cloudflare.com/client/v4/accounts/test-account/d1/database/test-database/query");
    assert.equal(request.headers.get("authorization"), "Bearer test-token");
    const body = await request.json();
    const statements = body.batch ?? [body];
    if (body.batch) batchSizes.push(body.batch.length);
    const result = statements.map(({ sql, params }) => {
      if (failQuery) return { success: false, results: [] };
      const statement = database.prepare(sql);
      if (sql.trimStart().startsWith("SELECT")) {
        return { success: true, results: statement.all(...params), meta: { changes: 0 } };
      }
      const { changes } = statement.run(...params);
      return { success: true, results: [], meta: { changes } };
    });
    return Response.json({ success: true, errors: [], messages: [], result });
  };

  try {
    const { handler } = await import("../triggers/database-lambda/index.js");
    const { SquareModel } = await import("../app/models/square.js");
    const readSquares = async (col, row) => {
      const [rows, error] = await SquareModel.get(col, row);
      assert.equal(error, null);
      return rows;
    };
    const write = (method, data) => handler({ method, body: { data } });
    await t.test("local cells are independent across squares", async () => {
      const cell = { col: 3, row: 4, x: 1, y: 2, color: "#123456" };
      const adjacent = { ...cell, x: 2 };
      const other = { ...cell, col: 5 };
      const updated = { ...cell, color: "#abcdef" };
      assert.equal((await write("POST", [cell, adjacent, other])).statusCode, 200);
      assert.equal((await write("PUT", [updated])).statusCode, 200);
      assert.equal((await readSquares(null, null)).length, 2);
      assert.deepEqual(await readSquares(3, 4), [
        { col: 3, row: 4, colors: { "1,2": updated.color, "2,2": adjacent.color } },
      ]);
      assert.equal((await write("DELETE", [cell])).statusCode, 200);
      assert.deepEqual(await readSquares(3, 4), [{ col: 3, row: 4, colors: { "2,2": adjacent.color } }]);
      await write("DELETE", [adjacent]);
      assert.deepEqual(await readSquares(3, 4), []);
      assert.deepEqual(await readSquares(5, 4), [{ col: 5, row: 4, colors: { "1,2": other.color } }]);
      await write("POST", [cell]);
      assert.deepEqual(await readSquares(3, 4), [{ col: 3, row: 4, colors: { "1,2": cell.color } }]);
      assert.deepEqual(batchSizes, [2, 1, 1, 1, 1]);
    });
    await t.test("invalid cell indices are rejected", async () => {
      const result = await write("POST", [{ x: 0, y: 1, col: 10, row: 0, color: "#000000" }]);
      assert.equal(result.statusCode, 400);
    });
    await t.test("D1 failures reject reads and preserve SQS partial failure reporting", async () => {
      failQuery = true;
      const [data, error] = await SquareModel.get(null, null);
      assert.equal(data, null);
      assert.match(error.message, /D1 query failed/);
      const result = await handler({ Records: [{ messageId: "retry-me", body: JSON.stringify({ method: "POST", body: { data: [{ x: 1, y: 1, col: 0, row: 0, color: "#112233" }] } }) }] });
      assert.deepEqual(result, { batchItemFailures: [{ itemIdentifier: "retry-me" }] });
    });
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of ["CLOUDFLARE_ACCOUNT_ID", "D1_DATABASE_ID", "CLOUDFLARE_API_TOKEN"]) {
      if (originalEnvironment[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnvironment[key];
    }
    database.close();
  }
});
