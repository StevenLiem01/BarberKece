import { HairGeometry } from "./types.js";

export interface ExtractHairGeometryOptions {
  /** The integer value representing hair in the category mask. Defaults to 1. */
  hairCategoryValue?: number;
  /** Minimum number of valid hair pixels required to consider the geometry valid. Defaults to 10. */
  minValidPixels?: number;
}

const DEFAULT_INVALID_GEOMETRY: HairGeometry = {
  centroidX: 0,
  centroidY: 0,
  topY: 0,
  bottomY: 0,
  leftX: 0,
  rightX: 0,
  isValid: false,
};

/**
 * Extracts a provider-neutral HairGeometry from a flat typed array of mask data.
 * The function scans the mask efficiently without allocating new arrays.
 * 
 * @param maskData Flat array containing segmentation mask values.
 * @param width Width of the mask image in pixels.
 * @param height Height of the mask image in pixels.
 * @param options Configuration for extraction (e.g. target category value, minimum pixel threshold).
 * @returns Normalized HairGeometry (coordinates in [0, 1] relative to bounds).
 */
export function extractHairGeometry(
  maskData: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options?: ExtractHairGeometryOptions
): HairGeometry {
  const targetVal = options?.hairCategoryValue ?? 1;
  const minPixels = options?.minValidPixels ?? 10;

  if (
    !maskData || 
    !Number.isInteger(width) || 
    !Number.isInteger(height) || 
    width <= 0 || 
    height <= 0
  ) {
    return { ...DEFAULT_INVALID_GEOMETRY };
  }

  const expectedLength = width * height;
  if (maskData.length !== expectedLength) {
    return { ...DEFAULT_INVALID_GEOMETRY };
  }

  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  let sumX = 0;
  let sumY = 0;
  let count = 0;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if (maskData[rowOffset + x] === targetVal) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumX += x;
        sumY += y;
        count++;
      }
    }
  }

  // Noise policy: if isolated noise triggers fewer pixels than the threshold, reject it.
  if (count < minPixels) {
    return { ...DEFAULT_INVALID_GEOMETRY };
  }

  return {
    // Normalization preserves the center of the bounding pixels
    centroidX: (sumX / count) / width,
    centroidY: (sumY / count) / height,
    // min is inclusive (top/left edge), max is inclusive (+1 for geometric outer bound)
    topY: minY / height,
    bottomY: (maxY + 1) / height,
    leftX: minX / width,
    rightX: (maxX + 1) / width,
    isValid: true,
  };
}
