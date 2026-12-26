export class DrawingController {
  constructor(model, view) {
    this.model = model;
    this.view = view;
  }

  async init() {
    this.parseURLParams();
    this.view.drawBoard();
    await this.loadGrid();
    this.bindEvents();
  }

  parseURLParams() {
    const queryString = window.location.search;
    const params = new URLSearchParams(queryString);
    this.tileCol = params.get('col') ?? params.get('x');
    this.tileRow = params.get('row') ?? params.get('y');
  }

  async loadGrid() {
    const [gridData, error] = await this.model.fetchGrid(this.tileCol, this.tileRow);
    if (error) {
      console.error('Error loading grid:', error);
      return;
    }
    this.view.renderGrid(gridData);
  }

  bindEvents() {
    this.view.bindColorInputClick(() => {
      if (this.model.isDeleting()) {
        this.model.setDeleting(false);
        this.view.hideEraseBorder();
        this.model.setColor('#FFFFFF');
      }
    });

    this.view.bindColorInputChange((e) => {
      this.model.setColor(e.target.value);
    });

    this.view.bindPointerDown((e) => {
      this.model.setDrawing(true);
      this.view.setPointerCapture(e.pointerId);
      this.view.updateMouseLocation(-1, -1);
      drawCell(e);
    });

    const drawCell = (event) => {
      if (!this.model.isDrawing()) return;

      const coords = this.view.getCanvasCoordinates(event);

      const x = coords.flooredX / this.view.square;
      const y = coords.flooredY / this.view.square;
      if (x < 0 || x >= 10 || y < 0 || y >= 10) return;

      if (this.view.hasLocationChanged(coords.flooredX, coords.flooredY)) {
        this.view.updateMouseLocation(coords.flooredX, coords.flooredY);
        this.view.drawSquare(coords.flooredX, coords.flooredY, this.model.getColor());

        this.model.addToStroke(x, y, this.model.getColor());
      }
    };
    this.view.bindPointerMove(drawCell);

    this.view.bindPointerUp(async () => {
      this.model.setDrawing(false);
      const [, error] = await this.model.saveStroke(Number(this.tileCol), Number(this.tileRow));
      if (error) console.error('Error saving stroke:', error);
    });

    this.view.bindPointerCancel(() => {
      this.model.setDrawing(false);
    });

    this.view.bindEraseClick(() => {
      const deleting = !this.model.isDeleting();
      this.model.setDeleting(deleting);

      if (deleting) {
        this.view.showEraseBorder();
        this.model.setColor('#FFFFFF');
      } else {
        this.view.hideEraseBorder();
        this.model.setColor('#000000');
      }
    });

    this.view.bindClearClick(async () => {
      const [, error] = await this.model.clearGrid(
        Number(this.tileCol), Number(this.tileRow)
      );
      if (error) {
        console.error('Error clearing grid:', error);
        return;
      }
      this.view.clearCanvas();
      this.view.closeModal();
      this.view.drawBoard();
    });

    this.view.bindWindowMouseMove((e) => {
      if (this.model.isDeleting()) {
        this.view.updateEraseBorderPosition(e.clientX, e.clientY);
      }
    });
  }
}
