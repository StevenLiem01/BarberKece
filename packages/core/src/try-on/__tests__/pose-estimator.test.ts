import { describe, expect, it } from "vitest";
import { extractPose } from "../pose-estimator.js";
import { LandmarkMap, NormalizedLandmark } from "../types.js";

describe("PoseEstimator", () => {
  const map: LandmarkMap = {
    leftEye: 0,
    rightEye: 1,
  };

  it("calculates neutral pose correctly", () => {
    // leftEye at (0.45, 0.5), rightEye at (0.55, 0.5)
    // dx = 0.1, dy = 0.0 -> roll = 0
    // distance = 0.1 normalized
    // If canvas is 1000x1000, pixel distance is 100
    const landmarks: NormalizedLandmark[] = [
      { x: 0.45, y: 0.5 },
      { x: 0.55, y: 0.5 },
    ];

    const pose = extractPose(landmarks, map, 1000, 1000);
    expect(pose).not.toBeNull();
    expect(pose?.anchor).toEqual({ x: 0.5, y: 0.5 });
    expect(pose?.roll).toBeCloseTo(0);
    expect(pose?.eyeDistancePx).toBeCloseTo(100);
  });

  it("calculates scaled pose correctly", () => {
    // leftEye at (0.4, 0.5), rightEye at (0.6, 0.5)
    // dx = 0.2
    // If canvas is 1000x1000, pixel distance is 200
    const landmarks: NormalizedLandmark[] = [
      { x: 0.4, y: 0.5 },
      { x: 0.6, y: 0.5 },
    ];

    const pose = extractPose(landmarks, map, 1000, 1000);
    expect(pose).not.toBeNull();
    expect(pose?.anchor).toEqual({ x: 0.5, y: 0.5 });
    expect(pose?.roll).toBeCloseTo(0);
    expect(pose?.eyeDistancePx).toBeCloseTo(200);
  });

  it("calculates positive roll correctly in square frame", () => {
    // dx = 0.1, dy = 0.1 -> angle is Math.PI / 4 (45 degrees)
    const landmarks: NormalizedLandmark[] = [
      { x: 0.45, y: 0.45 },
      { x: 0.55, y: 0.55 },
    ];

    const pose = extractPose(landmarks, map, 1000, 1000);
    expect(pose).not.toBeNull();
    expect(pose?.anchor).toEqual({ x: 0.5, y: 0.5 });
    expect(pose?.roll).toBeCloseTo(Math.PI / 4);
    // pixel distance = sqrt(100^2 + 100^2) = 141.42
    expect(pose?.eyeDistancePx).toBeCloseTo(141.42, 1);
  });

  it("calculates aspect-ratio corrected roll in non-square frame", () => {
    // Non-square frame: 480x640
    // Head roll 45 degrees means physical dx = dy.
    // If physical dy = 48, normalized dy = 48/640 = 0.075
    // If physical dx = 48, normalized dx = 48/480 = 0.100
    const landmarks: NormalizedLandmark[] = [
      { x: 0.5 - 0.05, y: 0.5 - 0.0375 },
      { x: 0.5 + 0.05, y: 0.5 + 0.0375 },
    ];

    const pose = extractPose(landmarks, map, 480, 640);
    expect(pose).not.toBeNull();
    // Because dxPx = 48 and dyPx = 48, the angle should be exactly 45 degrees
    expect(pose?.roll).toBeCloseTo(Math.PI / 4);
    // pixel distance = sqrt(48^2 + 48^2) = 67.88
    expect(pose?.eyeDistancePx).toBeCloseTo(67.88, 1);
  });

  it("returns equivalent physical eyeDistancePx across different resolutions with equivalent geometry", () => {
    // Consider a face that physically occupies 200 pixels width in a 1280x720 frame (dx = 200/1280 = 0.15625)
    // If we scale the frame up by 2x to 2560x1440, the physical pixel distance should double to 400.
    const landmarks1: NormalizedLandmark[] = [
      { x: 0.5 - 0.15625 / 2, y: 0.5 },
      { x: 0.5 + 0.15625 / 2, y: 0.5 },
    ];

    const pose1280 = extractPose(landmarks1, map, 1280, 720);
    expect(pose1280?.eyeDistancePx).toBeCloseTo(200);

    const pose2560 = extractPose(landmarks1, map, 2560, 1440);
    expect(pose2560?.eyeDistancePx).toBeCloseTo(400);
  });

  it("returns null if landmarks array is empty", () => {
    const pose = extractPose([], map, 1000, 1000);
    expect(pose).toBeNull();
  });

  it("returns null if required landmarks are missing", () => {
    const landmarks: NormalizedLandmark[] = [{ x: 0.45, y: 0.5 }];
    const pose = extractPose(landmarks, map, 1000, 1000);
    expect(pose).toBeNull();
  });

  it("returns null if canvas dimensions are invalid", () => {
    const landmarks: NormalizedLandmark[] = [
      { x: 0.45, y: 0.5 },
      { x: 0.55, y: 0.5 },
    ];
    expect(extractPose(landmarks, map, 0, 1000)).toBeNull();
    expect(extractPose(landmarks, map, 1000, -100)).toBeNull();
    expect(extractPose(landmarks, map, Number.NaN, 1000)).toBeNull();
  });

  it("handles z-coordinates if present", () => {
    const landmarks: NormalizedLandmark[] = [
      { x: 0.45, y: 0.5, z: 0.1 },
      { x: 0.55, y: 0.5, z: 0.2 },
    ];

    const pose = extractPose(landmarks, map, 1000, 1000);
    expect(pose).not.toBeNull();
    expect(pose?.anchor.z).toBeCloseTo(0.15);
  });

  it("returns null if landmark coordinates contain NaN or Infinity", () => {
    const landmarksWithNanX: NormalizedLandmark[] = [
      { x: Number.NaN, y: 0.5 },
      { x: 0.55, y: 0.5 },
    ];
    expect(extractPose(landmarksWithNanX, map, 1000, 1000)).toBeNull();

    const landmarksWithPosInf: NormalizedLandmark[] = [
      { x: Number.POSITIVE_INFINITY, y: 0.5 },
      { x: 0.55, y: 0.5 },
    ];
    expect(extractPose(landmarksWithPosInf, map, 1000, 1000)).toBeNull();
  });

  it("returns null if eye landmarks are coincident (degenerate zero distance)", () => {
    const coincidentLandmarks: NormalizedLandmark[] = [
      { x: 0.5, y: 0.5 },
      { x: 0.5, y: 0.5 },
    ];
    expect(extractPose(coincidentLandmarks, map, 1000, 1000)).toBeNull();
  });

  it("is mathematically repeatable for identical inputs", () => {
    const landmarks: NormalizedLandmark[] = [
      { x: 0.43, y: 0.48 },
      { x: 0.57, y: 0.52 },
    ];

    const pose1 = extractPose(landmarks, map, 1000, 1000);
    const pose2 = extractPose(landmarks, map, 1000, 1000);

    expect(pose1).toEqual(pose2);
  });
});
