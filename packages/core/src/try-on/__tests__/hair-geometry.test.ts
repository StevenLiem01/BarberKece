import { describe, it, expect } from "vitest";
import {
  extractHairGeometry,
  inverseLetterboxHairGeometry,
  mirrorHairGeometryHorizontal,
} from "../hair-geometry.js";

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
      0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0,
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
    const mask = new Uint8Array([1, 1, 1, 1, 1, 1, 1, 1, 1]);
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
    const mask = new Uint8Array([0, 1, 1, 0, 0, 0, 0, 0]);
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
    expect(extractHairGeometry(mask, 2, 2, { minValidPixels: 1 }).isValid).toBe(
      false,
    );

    // Look for 2 -> should pass
    const result = extractHairGeometry(mask, 2, 2, {
      hairCategoryValue: 2,
      minValidPixels: 1,
    });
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
    const mask = new Uint8Array([0, 0, 0, 0, 1, 0, 0, 0, 0]);

    // Default threshold is 10, so this 1 pixel should be rejected
    const defaultResult = extractHairGeometry(mask, 3, 3);
    expect(defaultResult.isValid).toBe(false);

    // Explicitly testing noise rejection
    const tightResult = extractHairGeometry(mask, 3, 3, { minValidPixels: 5 });
    expect(tightResult.isValid).toBe(false);

    // Allowing the pixel through
    const allowedResult = extractHairGeometry(mask, 3, 3, {
      minValidPixels: 1,
    });
    expect(allowedResult.isValid).toBe(true);
  });
});

describe("inverseLetterboxHairGeometry", () => {
  it("inverts vertical letterboxing for 1280x720 landscape video on 256x256 canvas", () => {
    // 1280x720 -> 256x144 centered on 256x256 => top/bottom padding = 56px
    // Top of active video = 56/256, bottom = 200/256
    const letterboxGeometry = {
      centroidX: 0.5,
      centroidY: 0.5,
      leftX: 0.25,
      rightX: 0.75,
      topY: 56 / 256,
      bottomY: 128 / 256, // exactly vertical midpoint of active video
      isValid: true,
    };

    const mapped = inverseLetterboxHairGeometry(letterboxGeometry, {
      sourceWidth: 1280,
      sourceHeight: 720,
      canvasWidth: 256,
      canvasHeight: 256,
    });

    expect(mapped.isValid).toBe(true);
    expect(mapped.leftX).toBeCloseTo(0.25, 6);
    expect(mapped.rightX).toBeCloseTo(0.75, 6);
    expect(mapped.topY).toBeCloseTo(0.0, 6);
    expect(mapped.bottomY).toBeCloseTo(0.5, 6);
    expect(mapped.centroidX).toBeCloseTo(0.5, 6);
    expect(mapped.centroidY).toBeCloseTo(0.5, 6);
  });

  it("inverts horizontal letterboxing for 720x1280 portrait video on 256x256 canvas", () => {
    // 720x1280 -> 144x256 centered on 256x256 => left/right padding = 56px
    const letterboxGeometry = {
      centroidX: 128 / 256,
      centroidY: 0.25,
      leftX: 56 / 256,
      rightX: 200 / 256,
      topY: 0.1,
      bottomY: 0.4,
      isValid: true,
    };

    const mapped = inverseLetterboxHairGeometry(letterboxGeometry, {
      sourceWidth: 720,
      sourceHeight: 1280,
      canvasWidth: 256,
      canvasHeight: 256,
    });

    expect(mapped.isValid).toBe(true);
    expect(mapped.leftX).toBeCloseTo(0.0, 6);
    expect(mapped.rightX).toBeCloseTo(1.0, 6);
    expect(mapped.topY).toBeCloseTo(0.1, 6);
    expect(mapped.bottomY).toBeCloseTo(0.4, 6);
    expect(mapped.centroidX).toBeCloseTo(0.5, 6);
    expect(mapped.centroidY).toBeCloseTo(0.25, 6);
  });

  it("acts as identity for square source video on square canvas", () => {
    const geom = {
      centroidX: 0.4,
      centroidY: 0.3,
      leftX: 0.2,
      rightX: 0.6,
      topY: 0.1,
      bottomY: 0.5,
      isValid: true,
    };

    const mapped = inverseLetterboxHairGeometry(geom, {
      sourceWidth: 512,
      sourceHeight: 512,
      canvasWidth: 256,
      canvasHeight: 256,
    });

    expect(mapped).toEqual(geom);
  });

  it("returns invalid geometry when region lies entirely inside letterbox padding", () => {
    const paddingOnly = {
      centroidX: 0.5,
      centroidY: 20 / 256,
      leftX: 0.2,
      rightX: 0.8,
      topY: 10 / 256,
      bottomY: 40 / 256, // strictly above 56/256
      isValid: true,
    };

    const mapped = inverseLetterboxHairGeometry(paddingOnly, {
      sourceWidth: 1280,
      sourceHeight: 720,
      canvasWidth: 256,
      canvasHeight: 256,
    });

    expect(mapped.isValid).toBe(false);
  });

  it("clamps coordinates partially overlapping padding to [0, 1]", () => {
    const overlapping = {
      centroidX: 0.5,
      centroidY: 0.5,
      leftX: 0.2,
      rightX: 0.8,
      topY: 30 / 256, // extends into top padding
      bottomY: 230 / 256, // extends into bottom padding
      isValid: true,
    };

    const mapped = inverseLetterboxHairGeometry(overlapping, {
      sourceWidth: 1280,
      sourceHeight: 720,
      canvasWidth: 256,
      canvasHeight: 256,
    });

    expect(mapped.isValid).toBe(true);
    expect(mapped.topY).toBe(0);
    expect(mapped.bottomY).toBe(1);
  });

  it("returns invalid geometry for invalid input geometry or invalid dimensions", () => {
    const valid = {
      centroidX: 0.5,
      centroidY: 0.5,
      leftX: 0.2,
      rightX: 0.8,
      topY: 0.3,
      bottomY: 0.7,
      isValid: true,
    };

    expect(
      inverseLetterboxHairGeometry(
        { ...valid, isValid: false },
        {
          sourceWidth: 1280,
          sourceHeight: 720,
          canvasWidth: 256,
          canvasHeight: 256,
        },
      ).isValid,
    ).toBe(false);

    expect(
      inverseLetterboxHairGeometry(valid, {
        sourceWidth: 0,
        sourceHeight: 720,
        canvasWidth: 256,
        canvasHeight: 256,
      }).isValid,
    ).toBe(false);

    expect(
      inverseLetterboxHairGeometry(valid, {
        sourceWidth: 1280,
        sourceHeight: NaN,
        canvasWidth: 256,
        canvasHeight: 256,
      }).isValid,
    ).toBe(false);
  });
});

describe("mirrorHairGeometryHorizontal", () => {
  it("mirrors X bounds and centroid horizontally while preserving Y coordinates", () => {
    const mirrored = mirrorHairGeometryHorizontal({
      centroidX: 0.3,
      centroidY: 0.25,
      leftX: 0.2,
      rightX: 0.5,
      topY: 0.1,
      bottomY: 0.4,
      isValid: true,
    });

    expect(mirrored.isValid).toBe(true);
    expect(mirrored.centroidX).toBeCloseTo(0.7, 6);
    expect(mirrored.leftX).toBeCloseTo(0.5, 6);
    expect(mirrored.rightX).toBeCloseTo(0.8, 6);
    expect(mirrored.centroidY).toBeCloseTo(0.25, 6);
    expect(mirrored.topY).toBeCloseTo(0.1, 6);
    expect(mirrored.bottomY).toBeCloseTo(0.4, 6);
  });

  it("returns invalid geometry when input is invalid", () => {
    const mirrored = mirrorHairGeometryHorizontal({
      centroidX: 0.3,
      centroidY: 0.25,
      leftX: 0.2,
      rightX: 0.5,
      topY: 0.1,
      bottomY: 0.4,
      isValid: false,
    });

    expect(mirrored.isValid).toBe(false);
  });
});
