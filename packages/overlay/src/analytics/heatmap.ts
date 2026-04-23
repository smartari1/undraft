export interface HeatmapPoint {
  x: number;
  y: number;
  selector: string;
  count: number;
}

export class HeatmapRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private points: HeatmapPoint[] = [];
  private visible = false;

  show(points: HeatmapPoint[]): void {
    this.points = points;
    this.visible = true;

    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.style.cssText =
        'position:fixed;top:0;left:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483646;opacity:0.6;';
      document.body.appendChild(this.canvas);
    }

    this.render();
    window.addEventListener('resize', this.handleResize);
  }

  hide(): void {
    this.visible = false;
    if (this.canvas) {
      this.canvas.remove();
      this.canvas = null;
    }
    window.removeEventListener('resize', this.handleResize);
  }

  toggle(points: HeatmapPoint[]): boolean {
    if (this.visible) {
      this.hide();
      return false;
    }
    this.show(points);
    return true;
  }

  private handleResize = (): void => {
    if (this.visible) this.render();
  };

  private render(): void {
    if (!this.canvas) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = width;
    this.canvas.height = height;

    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    // Resolve element positions and draw heatmap circles
    for (const point of this.points) {
      const positions = this.resolvePositions(point);
      for (const pos of positions) {
        this.drawHeatCircle(ctx, pos.x, pos.y, point.count);
      }
    }
  }

  private resolvePositions(point: HeatmapPoint): Array<{ x: number; y: number }> {
    // Try to find element by selector to get current position
    try {
      const el = document.querySelector(point.selector);
      if (el) {
        const rect = el.getBoundingClientRect();
        return [{ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }];
      }
    } catch {
      // Invalid selector
    }

    // Fallback to stored coordinates
    return [{ x: point.x, y: point.y }];
  }

  private drawHeatCircle(ctx: CanvasRenderingContext2D, x: number, y: number, count: number): void {
    const radius = Math.min(20 + count * 5, 60);
    const intensity = Math.min(count / 10, 1);

    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(239, 68, 68, ${0.4 + intensity * 0.4})`);
    gradient.addColorStop(0.5, `rgba(249, 115, 22, ${0.2 + intensity * 0.2})`);
    gradient.addColorStop(1, 'rgba(249, 115, 22, 0)');

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();

    // Count label
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(count), x, y);
  }
}
