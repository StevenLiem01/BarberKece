import { describe, it, expect } from "vitest";
import {
  calculateInferenceDimensions,
  TARGET_INFERENCE_WIDTH,
} from "../inference-dimensions";

describe("calculateInferenceDimensions", () => {
  it("computes 360x203 for 1280x720 landscape source input", () => {
    // 720 * (360 / 1280) = 202.5 -> Math.round(202.5) = 203
    const result = calculateInferenceDimensions(1280, 720);
    expect(result).toEqual({
      width: TARGET_INFERENCE_WIDTH,
      height: 203,
    });
  });

  it("computes 360x640 for 720x1280 portrait mobile source input", () => {
    // 1280 * (360 / 720) = 640
    const result = calculateInferenceDimensions(720, 1280);
    expect(result).toEqual({
      width: 360,
      height: 640,
    });
  });

  it("computes 360x270 for 640x480 standard 4:3 input", () => {
    // 480 * (360 / 640) = 270
    const result = calculateInferenceDimensions(640, 480);
    expect(result).toEqual({
      width: 360,
      height: 270,
    });
  });

  it("returns 0x0 for invalid or non-positive dimensions", () => {
    expect(calculateInferenceDimensions(0, 720)).toEqual({
      width: 0,
      height: 0,
    });
    expect(calculateInferenceDimensions(1280, 0)).toEqual({
      width: 0,
      height: 0,
    });
    expect(calculateInferenceDimensions(-100, 100)).toEqual({
      width: 0,
      height: 0,
    });
    expect(calculateInferenceDimensions(1280, 720, 0)).toEqual({
      width: 0,
      height: 0,
    });
  });

  it("allows custom target width while preserving aspect ratio", () => {
    const result = calculateInferenceDimensions(1280, 720, 480);
    // 720 * (480 / 1280) = 270
    expect(result).toEqual({
      width: 480,
      height: 270,
    });
  });
});
