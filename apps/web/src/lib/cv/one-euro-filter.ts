export class OneEuroFilter {
  private freq: number;
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private prevX: number | null = null;
  private prevDx: number | null = null;
  private prevTime: number | null = null;

  constructor(
    freq = 30, // Default frequency (Hz) fallback
    minCutoff = 1.0, // Minimum cutoff frequency
    beta = 0.0, // Cutoff slope
    dCutoff = 1.0, // Cutoff frequency for derivative
  ) {
    this.freq = freq;
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  reset(): void {
    this.prevX = null;
    this.prevDx = null;
    this.prevTime = null;
  }

  filter(x: number, timestamp: number): number {
    if (this.prevTime === null || this.prevX === null || this.prevDx === null) {
      this.prevTime = timestamp;
      this.prevX = x;
      this.prevDx = 0.0;
      return x;
    }

    const dt = Math.max((timestamp - this.prevTime) / 1000.0, 0.0001); // Avoid div by zero, expect dt > 0 in seconds
    const dx = (x - this.prevX) / dt;

    // Smooth the derivative
    const edx =
      this.alpha(this.dCutoff, dt) * dx +
      (1.0 - this.alpha(this.dCutoff, dt)) * this.prevDx;

    // Smooth the signal
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const result =
      this.alpha(cutoff, dt) * x + (1.0 - this.alpha(cutoff, dt)) * this.prevX;

    this.prevTime = timestamp;
    this.prevX = result;
    this.prevDx = edx;

    return result;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }
}
