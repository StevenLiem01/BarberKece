import { OneEuroFilter } from "./one-euro-filter";

export interface SmoothedPose {
  anchor: { x: number; y: number };
  eyeDistancePx: number;
  roll: number;
}

export class PoseSmoother {
  private xFilter: OneEuroFilter;
  private yFilter: OneEuroFilter;
  private eyeDistanceFilter: OneEuroFilter;
  private rollSinFilter: OneEuroFilter;
  private rollCosFilter: OneEuroFilter;

  constructor(freq = 30, minCutoff = 1.0, beta = 0.5, dCutoff = 1.0) {
    this.xFilter = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
    this.yFilter = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
    this.eyeDistanceFilter = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
    this.rollSinFilter = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
    this.rollCosFilter = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
  }

  reset(): void {
    this.xFilter.reset();
    this.yFilter.reset();
    this.eyeDistanceFilter.reset();
    this.rollSinFilter.reset();
    this.rollCosFilter.reset();
  }

  smooth(pose: SmoothedPose, timestamp: number): SmoothedPose {
    const x = this.xFilter.filter(pose.anchor.x, timestamp);
    const y = this.yFilter.filter(pose.anchor.y, timestamp);
    const eyeDistancePx = this.eyeDistanceFilter.filter(
      pose.eyeDistancePx,
      timestamp,
    );

    // Smooth roll by separating into sine and cosine to handle ±π boundary wraparound
    const rollSin = this.rollSinFilter.filter(Math.sin(pose.roll), timestamp);
    const rollCos = this.rollCosFilter.filter(Math.cos(pose.roll), timestamp);
    const roll = Math.atan2(rollSin, rollCos);

    return {
      anchor: { x, y },
      eyeDistancePx,
      roll,
    };
  }
}
