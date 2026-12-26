export class GridController {
  constructor(model, view) {
    this.model = model;
    this.view = view;
    this.square = 100;
  }

  async init() {
    this.view.drawBoard();
    await this.loadGrid();
    this.bindEvents();
  }

  async loadGrid() {
    const [coordinates, error] = await this.model.fetchCoordinates();
    if (error) {
      console.error('Error loading grid:', error);
      return;
    }
    this.view.renderCoordinates(coordinates);
  }

  bindEvents() {
    this.view.bindClickHandler(this.handleClick.bind(this));
    this.view.bindMouseMoveHandler(this.handleMouseMove.bind(this));

    window.addEventListener('load', () => this.loadGrid());
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        this.loadGrid();
      }
    });
  }

  handleClick(event) {
    const rect = this.view.getCanvasBoundingRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    this.navigateToSquare(x, y);
  }

  handleMouseMove(event) {
    const rect = this.view.getCanvasBoundingRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    this.view.updateHoverBorder(x, y);
  }

  navigateToSquare(x, y) {
    const flooredX = Math.floor(x / this.square);
    const flooredY = Math.floor(y / this.square);

    const params = new URLSearchParams({ col: flooredX, row: flooredY });
    const url = new URL('square.html', window.location.href);
    url.search = params.toString();

    window.location.href = url.toString();
  }
}
