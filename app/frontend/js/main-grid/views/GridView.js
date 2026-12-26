export class GridView {
  constructor() {
    this.board = document.getElementById('canvas');
    this.ctx = this.board.getContext('2d');
    this.border = document.getElementById('border');
    this.square = 100;
    this.borderLocation = { x: 0, y: 0 };
  }

  drawBoard() {
    for (let i = 1; i < 10; i++) {
      const startX = this.square * i;
      const startY = 0;
      this.ctx.beginPath();
      this.ctx.lineWidth = 0.5;
      this.ctx.strokeStyle = '#000000';
      this.ctx.moveTo(startX, startY);
      this.ctx.lineTo(startX, startY + 1000);
      this.ctx.stroke();
    }
    for (let i = 1; i < 10; i++) {
      const startY = this.square * i;
      const startX = 0;
      this.ctx.beginPath();
      this.ctx.lineWidth = 0.5;
      this.ctx.strokeStyle = '#000000';
      this.ctx.moveTo(startX, startY);
      this.ctx.lineTo(startX + 1000, startY);
      this.ctx.stroke();
    }
  }

  renderCoordinates(tiles) {
    this.ctx.clearRect(0, 0, this.board.width, this.board.height);
    const cellSize = this.square / 10;
    for (const { x, y, colors } of tiles) {
      colors.forEach((color, index) => {
        if (color === null) return;
        this.ctx.fillStyle = color;
        this.ctx.fillRect(
          x * this.square + (index % 10) * cellSize,
          y * this.square + Math.floor(index / 10) * cellSize,
          cellSize, cellSize
        );
      });
    }
    this.drawBoard();
  }

  updateHoverBorder(x, y) {
    const flooredX = Math.floor(x / this.square) * this.square;
    const flooredY = Math.floor(y / this.square) * this.square;

    if (flooredX !== this.borderLocation.x || flooredY !== this.borderLocation.y) {
      this.border.style.top = `${flooredY}px`;
      this.border.style.left = `${flooredX}px`;
      this.borderLocation.x = flooredX;
      this.borderLocation.y = flooredY;
    }
  }

  getCanvasBoundingRect() {
    return this.board.getBoundingClientRect();
  }

  bindClickHandler(handler) {
    this.board.addEventListener('click', handler);
  }

  bindMouseMoveHandler(handler) {
    this.board.addEventListener('mousemove', handler);
  }
}
