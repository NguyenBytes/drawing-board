import { requestJSON } from "../../lib/http.js";

export class GridModel {
  constructor() {
    this.coordinates = [];
  }

  async fetchCoordinates() {
    const [data, error] = await requestJSON('/api/squares');
    if (error) return [null, error];
    this.coordinates = data.data;
    return [this.coordinates, null];
  }

  getCoordinates() {
    return this.coordinates;
  }
}
