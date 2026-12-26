import { queryD1 } from "../lib/db.js";
import { enqueueCoordinateRequest } from "../lib/sqs.js";

export class SquareModel {
  static async get(col, row) {
    let sql = `SELECT col, row, color_blob FROM squares WHERE color_blob <> '{}'`;
    const params = [];

    for (const [axis, value] of [["col", col], ["row", row]]) {
      if (value != null) {
        sql += ` AND ${axis} = ?`;
        params.push(value);
      }
    }

    const [result, error] = await queryD1(sql, params);
    if (error) return [null, error];
    try {
      const squares = result.results.map(({ col, row, color_blob }) => ({
        col, row, colors: JSON.parse(color_blob),
      }));
      return [squares, null];
    } catch (error) {
      return [null, error];
    }
  }

  static async #enqueue(method, points) {
    const [, error] = await enqueueCoordinateRequest(method, points);
    if (error) return [null, error];
    return [{ queued: true, count: points.length }, null];
  }

  static post(points) {
    return this.#enqueue("POST", points);
  }

  static put(points) {
    return this.#enqueue("PUT", points);
  }

  static delete(points) {
    return this.#enqueue("DELETE", points);
  }
}
