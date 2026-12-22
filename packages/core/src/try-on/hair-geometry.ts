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
  options?: ExtractHairGeometryOptions,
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
    centroidX: sumX / count / width,
    centroidY: sumY / count / height,
    // min is inclusive (top/left edge), max is inclusive (+1 for geometric outer bound)
    topY: minY / height,
    bottomY: (maxY + 1) / height,
    leftX: minX / width,
    rightX: (maxX + 1) / width,
    isValid: true,
  };
}

export interface LetterboxDimensions {
  sourceWidth: number;
  sourceHeight: number;
  canvasWidth: number;
  canvasHeight: number;
}

function clampUnit(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/**
 * Inverse-maps normalized HairGeometry from letterboxed segmentation-canvas
 * coordinate space [0, 1] back into normalized source-video coordinate space [0, 1].
 *
 * Assumes the source video was aspect-ratio-preserved and centered inside the
 * segmentation canvas using `scale = min(canvasWidth / sourceWidth, canvasHeight / sourceHeight)`.
 *
 * Returns an invalid HairGeometry if input geometry is invalid, dimensions are invalid,
 * or the mapped region falls completely outside the active source content bounds.
 */
export function inverseLetterboxHairGeometry(
  geometry: HairGeometry,
  dimensions: LetterboxDimensions,
): HairGeometry {
  if (!geometry.isValid) {
    return { ...DEFAULT_INVALID_GEOMETRY };
  }

  const { sourceWidth, sourceHeight, canvasWidth, canvasHeight } = dimensions;
  if (
    !Number.isFinite(sourceWidth) ||
    !Number.isFinite(sourceHeight) ||
    !Number.isFinite(canvasWidth) ||
    !Number.isFinite(canvasHeight) ||
    sourceWidth <= 0 ||
    sourceHeight <= 0 ||
    canvasWidth <= 0 ||
    canvasHeight <= 0
  ) {
    return { ...DEFAULT_INVALID_GEOMETRY };
  }

  const scale = Math.min(
    canvasWidth / sourceWidth,
    canvasHeight / sourceHeight,
  );
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const offsetX = (canvasWidth - drawWidth) / 2;
  const offsetY = (canvasHeight - drawHeight) / 2;

  const normOffsetX = offsetX / canvasWidth;
  const normOffsetY = offsetY / canvasHeight;
  const normContentWidth = drawWidth / canvasWidth;
  const normContentHeight = drawHeight / canvasHeight;

  const mapX = (u: number) => clampUnit((u - normOffsetX) / normContentWidth);
  const mapY = (v: number) => clampUnit((v - normOffsetY) / normContentHeight);

  const leftX = mapX(geometry.leftX);
  const rightX = mapX(geometry.rightX);
  const topY = mapY(geometry.topY);
  const bottomY = mapY(geometry.bottomY);

  if (rightX <= leftX || bottomY <= topY) {
    return { ...DEFAULT_INVALID_GEOMETRY };
  }

  return {
    centroidX: mapX(geometry.centroidX),
    centroidY: mapY(geometry.centroidY),
    topY,
    bottomY,
    leftX,
    rightX,
    isValid: true,
  };
}

/**
 * Mirrors normalized HairGeometry horizontally (x -> 1 - x) to align unmirrored
 * source-video geometry with a horizontally mirrored user-facing camera canvas.
 */
export function mirrorHairGeometryHorizontal(
  geometry: HairGeometry,
): HairGeometry {
  if (!geometry.isValid) {
    return { ...DEFAULT_INVALID_GEOMETRY };
  }

  return {
    centroidX: clampUnit(1 - geometry.centroidX),
    centroidY: clampUnit(geometry.centroidY),
    topY: clampUnit(geometry.topY),
    bottomY: clampUnit(geometry.bottomY),
    leftX: clampUnit(1 - geometry.rightX),
    rightX: clampUnit(1 - geometry.leftX),
    isValid: true,
  };
}
