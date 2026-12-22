import { describe, it, expect, beforeEach } from "vitest";
import { PoseSmoother } from "../pose-smoother";

describe("PoseSmoother", () => {
  let smoother: PoseSmoother;

  beforeEach(() => {
    smoother = new PoseSmoother(30, 1.0, 0.5, 1.0);
  });

  it("should return the exact input on the first call (no history)", () => {
    const pose = {
      anchor: { x: 10, y: 20 },
      eyeDistancePx: 2,
      roll: Math.PI / 4,
    };
    const smoothed = smoother.smooth(pose as any, 1000);
    expect(smoothed.anchor.x).toBe(10);
    expect(smoothed.anchor.y).toBe(20);
    expect(smoothed.eyeDistancePx).toBe(2);
    expect(smoothed.roll).toBeCloseTo(Math.PI / 4, 5);
  });

  it("should handle roll angle wraparound across ±π smoothly", () => {
    // Start slightly below π
    const pose1 = {
      anchor: { x: 0, y: 0 },
      eyeDistancePx: 1,
      roll: Math.PI - 0.1,
    };
    smoother.smooth(pose1 as any, 1000);

    // Step slightly above -π (which is physically very close to the previous angle)
    const pose2 = {
      anchor: { x: 0, y: 0 },
      eyeDistancePx: 1,
      roll: -Math.PI + 0.1,
    };
    const smoothed = smoother.smooth(pose2 as any, 1033);

    // The smoothed value should NOT drop through 0. It should stay near ±π.
    // Since it's averaging sin and cos, the magnitude of the angle should be near π.
    expect(Math.abs(smoothed.roll)).toBeGreaterThan(Math.PI - 0.5);
  });

  it("should reset all filters", () => {
    const pose1 = { anchor: { x: 10, y: 10 }, eyeDistancePx: 1, roll: 0 };
    const pose2 = { anchor: { x: 20, y: 20 }, eyeDistancePx: 2, roll: 1 };

    smoother.smooth(pose1 as any, 1000);
    smoother.smooth(pose2 as any, 1033);

    smoother.reset();

    // After reset, it should behave like the first call
    const pose3 = { anchor: { x: 50, y: 50 }, eyeDistancePx: 5, roll: 2 };
    const smoothed = smoother.smooth(pose3 as any, 2000);

    expect(smoothed.anchor.x).toBe(50);
    expect(smoothed.anchor.y).toBe(50);
    expect(smoothed.eyeDistancePx).toBe(5);
    expect(smoothed.roll).toBeCloseTo(2, 5);
  });
});
