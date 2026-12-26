import { queryD1 } from "../lib/db.js";
import { enqueueCoordinateRequest } from "../lib/sqs.js";

function fromRow({ x, y, color_blob }) {
  return { x, y, colors: JSON.parse(color_blob) };
}

export class SquareModel {
  static async get(x, y) {
    let sql = `SELECT x, y, color_blob FROM squares WHERE date_deleted IS NULL`;
    const params = [];

    for (const [axis, value] of [["x", x], ["y", y]]) {
      if (value != null) {
        sql += ` AND ${axis} = ?`;
        params.push(value);
      }
    }

    const [result, error] = await queryD1(sql, params);
    if (error) return [null, error];
    try {
      return [(result.results ?? []).map(fromRow), null];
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
