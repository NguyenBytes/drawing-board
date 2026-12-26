export function* cellsInSquares(squares) {
  for (const { col, row, colors } of squares) {
    for (const [key, color] of Object.entries(colors)) {
      const [x, y] = key.split(',').map(Number);
      yield { col, row, x, y, color };
    }
  }
}
