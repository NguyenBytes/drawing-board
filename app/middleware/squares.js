import { Router } from "express";
import { requestFailure } from "../lib/httpMiddleware.js";
import { SquareModel } from "../models/square.js";

export const squares = Router();

const isIndex = (value) => Number.isInteger(value) && value >= 0 && value < 10;
const isColor = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function validateEdits(body, method) {
  if (!isObject(body) || Object.keys(body).some((key) => key !== "data") ||
    !Array.isArray(body.data) || body.data.length < 1 || body.data.length > 100) {
    return [null, "Expected a data array with 1 to 100 cell edits"];
  }

  const deleting = method === "DELETE";
  const fields = ["x", "y", "col", "row", "color"];
  const points = [];
  for (const edit of body.data) {
    if (!isObject(edit) || Object.keys(edit).some((key) => !fields.includes(key)) ||
      ![edit.x, edit.y, edit.col, edit.row].every(isIndex)) {
      return [null, "Each edit requires x, y, col, and row integers from 0 to 9"];
    }

    const { x, y, col, row, color } = edit;
    if ((!deleting || Object.hasOwn(edit, "color")) && !isColor(color)) {
      return [null, "Color must be a six-digit hex string"];
    }
    points.push(deleting ? { x, y, col, row } : { x, y, col, row, color });
  }
  return [points, null];
}

squares.get("/", async (req, res) => {
  if ([req.query.col, req.query.row].some((value) =>
    value != null && (typeof value !== "string" || !/^[0-9]$/.test(value)))) {
    return res.status(400).json({ error: "Tile coordinates must be from 0 to 9" });
  }

  const col = req.query.col == null ? null : Number(req.query.col);
  const row = req.query.row == null ? null : Number(req.query.row);

  const [rows, error] = await SquareModel.get(col, row);
  if (error) return requestFailure(res, error);
  res.json({ success: true, count: rows.length, data: rows });
});

squares.post("/", async (req, res) => {
  const [points, validationError] = validateEdits(req.body, "POST");
  if (validationError) return res.status(400).json({ error: validationError });

  const [result, error] = await SquareModel.post(points);
  if (error) return requestFailure(res, error);
  res.status(202).json({ success: true, ...result });
});

squares.put("/", async (req, res) => {
  const [points, validationError] = validateEdits(req.body, "PUT");
  if (validationError) return res.status(400).json({ error: validationError });

  const [result, error] = await SquareModel.put(points);
  if (error) return requestFailure(res, error);
  res.status(202).json({ success: true, ...result });
});

squares.delete("/", async (req, res) => {
  const [points, validationError] = validateEdits(req.body, "DELETE");
  if (validationError) return res.status(400).json({ error: validationError });

  const [result, error] = await SquareModel.delete(points);
  if (error) return requestFailure(res, error);
  res.status(202).json({ success: true, ...result });
});
