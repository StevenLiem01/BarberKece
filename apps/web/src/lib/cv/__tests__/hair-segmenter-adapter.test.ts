import { describe, it, expect, vi } from "vitest";
import { extractGeometryFromSegmenterResult } from "../hair-segmenter-adapter";
import { ImageSegmenterResult, MPMask } from "@mediapipe/tasks-vision";

describe("extractGeometryFromSegmenterResult", () => {
  it("extracts valid geometry and closes the mask exactly once on success", () => {
    const maskData = new Uint8Array([0, 1, 1, 0, 0, 1, 1, 0]);
    const closeSpy = vi.fn();
    
    const fakeMask = {
      width: 4,
      height: 2,
      getAsUint8Array: () => maskData,
      close: closeSpy,
    } as unknown as MPMask;

    const fakeResult = {
      categoryMask: fakeMask,
    } as ImageSegmenterResult;

    const geometry = extractGeometryFromSegmenterResult(fakeResult, { 
      hairCategoryValue: 1, 
      minValidPixels: 1 
    });
    
    expect(geometry.isValid).toBe(true);
    expect(geometry.leftX).toBe(0.25);
    expect(geometry.rightX).toBe(0.75);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it("returns invalid geometry safely when result is null or missing category mask", () => {
    expect(extractGeometryFromSegmenterResult(null).isValid).toBe(false);
    expect(extractGeometryFromSegmenterResult(undefined).isValid).toBe(false);

    const emptyResult = {} as ImageSegmenterResult;
    expect(extractGeometryFromSegmenterResult(emptyResult).isValid).toBe(false);
  });

  it("closes all unique masks in the result exactly once (deduplication)", () => {
    const closeSpyCategoryAndConfidence = vi.fn();
    const closeSpyConfidence2 = vi.fn();

    // The SAME object is referenced as both categoryMask and the first element of confidenceMasks
    const sharedMask = { 
      getAsUint8Array: () => new Uint8Array([0,0,0,0]), 
      width: 2, 
      height: 2, 
      close: closeSpyCategoryAndConfidence 
    } as unknown as MPMask;

    const otherConfidenceMask = { 
      close: closeSpyConfidence2 
    } as unknown as MPMask;

    const fakeResult = {
      categoryMask: sharedMask,
      confidenceMasks: [
        sharedMask, // Alias to test Set deduplication
        otherConfidenceMask,
      ],
    } as ImageSegmenterResult;

    const geometry = extractGeometryFromSegmenterResult(fakeResult);
    
    expect(geometry.isValid).toBe(false); // all 0s -> invalid, but returns safely WITHOUT throwing
    
    // Exactly-once cleanup for the shared object
    expect(closeSpyCategoryAndConfidence).toHaveBeenCalledTimes(1);
    
    // Exactly-once cleanup for the other object
    expect(closeSpyConfidence2).toHaveBeenCalledTimes(1);
  });

  it("propagates genuine errors and closes masks exactly once on failure", () => {
    const closeSpyCategory = vi.fn();
    const closeSpyConfidence = vi.fn();
    
    const sharedMask = {
      width: 4,
      height: 2,
      getAsUint8Array: () => {
        throw new Error("Simulated WASM error");
      },
      close: closeSpyCategory,
    } as unknown as MPMask;

    const fakeResult = {
      categoryMask: sharedMask,
      confidenceMasks: [
        sharedMask,
        { close: closeSpyConfidence } as unknown as MPMask
      ]
    } as ImageSegmenterResult;

    expect(() => {
      extractGeometryFromSegmenterResult(fakeResult);
    }).toThrow("Simulated WASM error");
    
    // Cleanup must still run exactly once for all owned unique masks
    expect(closeSpyCategory).toHaveBeenCalledTimes(1);
    expect(closeSpyConfidence).toHaveBeenCalledTimes(1);
  });

  it("extracts correctly using a custom category value", () => {
    const maskData = new Uint8Array([0, 2, 2, 0]);
    const fakeMask = {
      width: 2,
      height: 2,
      getAsUint8Array: () => maskData,
      close: vi.fn(),
    } as unknown as MPMask;

    const fakeResult = { categoryMask: fakeMask } as ImageSegmenterResult;

    // default category is 1, should return invalid
    expect(extractGeometryFromSegmenterResult(fakeResult).isValid).toBe(false);
    
    // custom category 2 should pass
    const geometry = extractGeometryFromSegmenterResult(fakeResult, { 
      hairCategoryValue: 2, 
      minValidPixels: 1 
    });
    expect(geometry.isValid).toBe(true);
  });

  it("extracts dimensions strictly from MPMask width/height", () => {
    const maskData = new Uint8Array([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]); // 16 pixels
    const fakeMask = {
      width: 8,
      height: 2,
      getAsUint8Array: () => maskData,
      close: vi.fn(),
    } as unknown as MPMask;

    const fakeResult = { categoryMask: fakeMask } as ImageSegmenterResult;

    const geometry = extractGeometryFromSegmenterResult(fakeResult, { minValidPixels: 1 });
    
    // Bounds should reflect the 8x2 dimensions correctly.
    // If it assumed e.g. 4x4, the bounds would be wrong.
    // All ones means left=0, right=1.0 (actually (7+1)/8 = 1.0)
    expect(geometry.isValid).toBe(true);
    expect(geometry.leftX).toBe(0);
    expect(geometry.rightX).toBe(1.0);
    expect(geometry.topY).toBe(0);
    expect(geometry.bottomY).toBe(1.0);
  });
});
