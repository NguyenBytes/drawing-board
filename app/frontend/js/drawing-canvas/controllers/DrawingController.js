export class DrawingController {
  constructor(model, view) {
    this.model = model;
    this.view = view;
    this.urlParams = null;
  }

  async init() {
    this.parseURLParams();
    this.view.drawBoard();
    await this.loadGrid();
    this.bindEvents();
  }

  parseURLParams() {
    const queryString = window.location.search;
    this.urlParams = new URLSearchParams(queryString);
  }

  async loadGrid() {
    const x = this.urlParams.get('x');
    const y = this.urlParams.get('y');

    const [gridData, error] = await this.model.fetchGrid(x, y);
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

      const col = coords.flooredX / this.view.square;
      const row = coords.flooredY / this.view.square;
      if (col < 0 || col >= 10 || row < 0 || row >= 10) return;

      if (this.view.hasLocationChanged(coords.flooredX, coords.flooredY)) {
        this.view.updateMouseLocation(coords.flooredX, coords.flooredY);
        this.view.drawSquare(coords.flooredX, coords.flooredY, this.model.getColor());

        this.model.addToStroke(col, row, this.model.getColor());
      }
    };
    this.view.bindPointerMove(drawCell);

    this.view.bindPointerUp(async () => {
      const x = parseInt(this.urlParams.get('x'));
      const y = parseInt(this.urlParams.get('y'));
      this.model.setDrawing(false);
      const [, error] = await this.model.saveStroke(x, y);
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
        Number(this.urlParams.get('x')), Number(this.urlParams.get('y'))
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
