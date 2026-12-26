import { cellsInSquares } from "../../lib/cells.js";
import { requestJSON } from "../../lib/http.js";

export class DrawingModel {
  constructor() {
    this.grid = Array(100).fill(null);
    this.stroke = [];
    this.color = '#000000';
    this.deleting = false;
    this.drawing = false;
  }

  async fetchGrid(col, row) {
    const [data, error] = await requestJSON(`/api/squares?col=${col}&row=${row}`);
    if (error) return [null, error];
    this.grid = Array(100).fill(null);
    for (const { x, y, color } of cellsInSquares(data.data)) this.grid[y * 10 + x] = color;
    return [this.grid, null];
  }

  async saveStroke(col, row) {
    const stroke = this.stroke;
    const strokeLength = stroke.length;
    const cells = new Map(stroke.map((cell) => [cell.y * 10 + cell.x, cell]));
    const data = Array.from(cells.values(), (cell) => ({ col, row, ...cell }));
    if (!data.length) return [null, null];

    const result = await requestJSON('/api/squares', {
      method: this.deleting ? 'DELETE' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }),
    });
    if (!result[1] && this.stroke === stroke) {
      this.stroke = stroke.slice(strokeLength);
    }
    return result;
  }

  async clearGrid(col, row) {
    const data = Array.from({ length: 100 }, (_, index) => ({
      col, row, x: index % 10, y: Math.floor(index / 10),
    }));
    const result = await requestJSON('/api/squares', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }),
    });
    if (!result[1]) this.grid = Array(100).fill(null);
    return result;
  }

  addToStroke(x, y, color) {
    this.stroke.push({ x, y, color });
  }

  setColor(color) {
    this.color = color;
  }

  getColor() {
    return this.color;
  }

  setDeleting(value) {
    this.deleting = value;
    if (value) {
      this.color = '#FFFFFF';
    }
  }

  isDeleting() {
    return this.deleting;
  }

  setDrawing(value) {
    this.drawing = value;
  }

  isDrawing() {
    return this.drawing;
  }

  getGrid() {
    return this.grid;
  }
}
