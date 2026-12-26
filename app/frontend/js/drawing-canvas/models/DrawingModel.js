import { requestJSON } from "../../lib/http.js";

export class DrawingModel {
  constructor() {
    this.grid = Array(100).fill(null);
    this.stroke = [];
    this.color = '#000000';
    this.deleting = false;
    this.drawing = false;
  }

  async fetchGrid(x, y) {
    const [data, error] = await requestJSON(`/api/squares?x=${x}&y=${y}`);
    if (error) return [null, error];
    this.grid = data.data[0]?.colors ?? Array(100).fill(null);
    return [this.grid, null];
  }

  async saveStroke(x, y) {
    const stroke = this.stroke;
    const strokeLength = stroke.length;
    const cells = new Map(stroke.map((cell) => [cell.row * 10 + cell.col, cell]));
    const data = Array.from(cells.values(), (cell) => ({ x, y, ...cell }));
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

  async clearGrid(x, y) {
    const data = Array.from({ length: 100 }, (_, index) => ({
      x, y, col: index % 10, row: Math.floor(index / 10),
    }));
    const result = await requestJSON('/api/squares', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }),
    });
    if (!result[1]) this.grid = Array(100).fill(null);
    return result;
  }

  addToStroke(col, row, color) {
    this.stroke.push({ col, row, color });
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
