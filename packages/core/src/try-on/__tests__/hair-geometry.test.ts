import { describe, it, expect } from "vitest";
import { extractHairGeometry } from "../hair-geometry.js";

describe("extractHairGeometry", () => {
  it("returns invalid geometry for an empty mask", () => {
    const mask = new Uint8Array(0);
    const result = extractHairGeometry(mask, 0, 0);
    expect(result.isValid).toBe(false);
  });

  it("returns invalid geometry for an all-background mask", () => {
    const mask = new Uint8Array([0, 0, 0, 0]);
    const result = extractHairGeometry(mask, 2, 2, { minValidPixels: 1 });
    expect(result.isValid).toBe(false);
  });

  it("extracts a simple rectangular hair region", () => {
    // 4x4 image
    // 0 0 0 0
    // 0 1 1 0
    // 0 1 1 0
    // 0 0 0 0
    const mask = new Uint8Array([
      0, 0, 0, 0,
      0, 1, 1, 0,
      0, 1, 1, 0,
      0, 0, 0, 0,
    ]);
    const result = extractHairGeometry(mask, 4, 4, { minValidPixels: 1 });
    expect(result.isValid).toBe(true);
    // Centroid of (1,1), (2,1), (1,2), (2,2)
    // sumX = 1+2+1+2 = 6, count = 4 -> 1.5. Normalized: 1.5 / 4 = 0.375
    expect(result.centroidX).toBeCloseTo(0.375);
    expect(result.centroidY).toBeCloseTo(0.375);
    // Bounds
    expect(result.leftX).toBe(1 / 4); // 0.25
    expect(result.rightX).toBe(3 / 4); // 0.75
    expect(result.topY).toBe(1 / 4); // 0.25
    expect(result.bottomY).toBe(3 / 4); // 0.75
  });

  it("handles a hair region touching image boundaries", () => {
    // 3x3 image
    // 1 1 1
    // 1 1 1
    // 1 1 1
    const mask = new Uint8Array([
      1, 1, 1,
      1, 1, 1,
      1, 1, 1,
    ]);
    const result = extractHairGeometry(mask, 3, 3, { minValidPixels: 1 });
    expect(result.isValid).toBe(true);
    expect(result.leftX).toBe(0);
    expect(result.rightX).toBe(1);
    expect(result.topY).toBe(0);
    expect(result.bottomY).toBe(1);
    // Centroid of a full 3x3 square is exactly in the middle (1, 1) -> 1 / 3 is roughly 0.333, but actually sumX = 9, avgX = 1 -> 1/3 = 0.333... wait, for 0,1,2, sum is 3. 3 * 3 = 9. 9 / 9 = 1. Normalized: 1 / 3 = 0.3333.
    expect(result.centroidX).toBeCloseTo(1 / 3); 
  });

  it("extracts a single-pixel region correctly if threshold is 1", () => {
    // 2x2 image
    // 0 0
    // 0 1
    const mask = new Uint8Array([0, 0, 0, 1]);
    const result = extractHairGeometry(mask, 2, 2, { minValidPixels: 1 });
    expect(result.isValid).toBe(true);
    expect(result.leftX).toBe(0.5);
    expect(result.rightX).toBe(1.0);
    expect(result.topY).toBe(0.5);
    expect(result.bottomY).toBe(1.0);
    expect(result.centroidX).toBe(0.5); // x=1 -> 1/2 = 0.5
    expect(result.centroidY).toBe(0.5);
  });

  it("handles non-square mask dimensions", () => {
    // 4x2 image (width 4, height 2)
    // 0 1 1 0
    // 0 0 0 0
    const mask = new Uint8Array([
      0, 1, 1, 0,
      0, 0, 0, 0,
    ]);
    const result = extractHairGeometry(mask, 4, 2, { minValidPixels: 1 });
    expect(result.isValid).toBe(true);
    expect(result.leftX).toBe(0.25);
    expect(result.rightX).toBe(0.75);
    expect(result.topY).toBe(0.0);
    expect(result.bottomY).toBe(0.5);
  });

  it("returns invalid geometry for invalid width or height", () => {
    const mask = new Uint8Array([1, 1]);
    expect(extractHairGeometry(mask, -1, 2).isValid).toBe(false);
    expect(extractHairGeometry(mask, 2, 0).isValid).toBe(false);
    expect(extractHairGeometry(mask, NaN, 2).isValid).toBe(false);
  });

  it("returns invalid geometry for data-length / dimension mismatch", () => {
    const mask = new Uint8Array([1, 1, 1]); // 3 elements
    const result = extractHairGeometry(mask, 2, 2); // expects 4 elements
    expect(result.isValid).toBe(false);
  });

  it("respects target category selection", () => {
    // 2x2 image
    // 0 2
    // 2 0
    const mask = new Uint8Array([0, 2, 2, 0]);
    
    // Look for 1 (default) -> should fail
    expect(extractHairGeometry(mask, 2, 2, { minValidPixels: 1 }).isValid).toBe(false);

    // Look for 2 -> should pass
    const result = extractHairGeometry(mask, 2, 2, { hairCategoryValue: 2, minValidPixels: 1 });
    expect(result.isValid).toBe(true);
    expect(result.leftX).toBe(0);
    expect(result.rightX).toBe(1);
  });

  it("ensures normalized coordinates remain within valid [0, 1] range", () => {
    const mask = new Uint8Array([1, 0, 0, 1]);
    const result = extractHairGeometry(mask, 2, 2, { minValidPixels: 1 });
    expect(result.isValid).toBe(true);
    expect(result.leftX).toBeGreaterThanOrEqual(0);
    expect(result.rightX).toBeLessThanOrEqual(1);
    expect(result.topY).toBeGreaterThanOrEqual(0);
    expect(result.bottomY).toBeLessThanOrEqual(1);
    expect(result.centroidX).toBeGreaterThanOrEqual(0);
    expect(result.centroidX).toBeLessThanOrEqual(1);
    expect(result.centroidY).toBeGreaterThanOrEqual(0);
    expect(result.centroidY).toBeLessThanOrEqual(1);
  });

  it("is deterministic on repeated extraction", () => {
    const mask = new Uint8Array([0, 1, 0, 1]);
    const first = extractHairGeometry(mask, 2, 2, { minValidPixels: 1 });
    const second = extractHairGeometry(mask, 2, 2, { minValidPixels: 1 });
    expect(first).toEqual(second);
  });

  it("rejects isolated noise based on minValidPixels policy", () => {
    // 3x3 image
    // 0 0 0
    // 0 1 0
    // 0 0 0
    const mask = new Uint8Array([
      0, 0, 0,
      0, 1, 0,
      0, 0, 0,
    ]);
    
    // Default threshold is 10, so this 1 pixel should be rejected
    const defaultResult = extractHairGeometry(mask, 3, 3);
    expect(defaultResult.isValid).toBe(false);

    // Explicitly testing noise rejection
    const tightResult = extractHairGeometry(mask, 3, 3, { minValidPixels: 5 });
    expect(tightResult.isValid).toBe(false);

    // Allowing the pixel through
    const allowedResult = extractHairGeometry(mask, 3, 3, { minValidPixels: 1 });
    expect(allowedResult.isValid).toBe(true);
  });
});
