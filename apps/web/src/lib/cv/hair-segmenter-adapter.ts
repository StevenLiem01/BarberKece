import { ImageSegmenterResult, MPMask } from "@mediapipe/tasks-vision";
import { HairGeometry, extractHairGeometry } from "@barberkece/core/try-on";

export interface HairSegmenterAdapterOptions {
  /** The value representing hair in the category mask. Defaults to 1. */
  hairCategoryValue?: number;
  /** Minimum pixels required to consider the geometry valid. Defaults to 10. */
  minValidPixels?: number;
}

const INVALID_GEOMETRY: HairGeometry = {
  centroidX: 0,
  centroidY: 0,
  topY: 0,
  bottomY: 0,
  leftX: 0,
  rightX: 0,
  isValid: false,
};

/**
 * Extracts provider-neutral HairGeometry from a MediaPipe ImageSegmenterResult.
 *
 * OWNERSHIP CONTRACT:
 * This adapter assumes full ownership of the `ImageSegmenterResult` and its resources.
 * It guarantees that all `MPMask` objects within the result (category masks and confidence masks)
 * are synchronously closed before this function returns, preventing WebGL/WASM resource leaks.
 * Do not attempt to use the `ImageSegmenterResult` or its masks after calling this function.
 *
 * @param result The raw result from MediaPipe ImageSegmenter.
 * @param options Configuration for extraction (e.g., target category).
 * @returns The computed HairGeometry. If no valid mask is found, returns an invalid geometry.
 */
export function extractGeometryFromSegmenterResult(
  result: ImageSegmenterResult | null | undefined,
  options?: HairSegmenterAdapterOptions,
): HairGeometry {
  if (!result) {
    return { ...INVALID_GEOMETRY };
  }

  // 1. Locate all masks to ensure proper cleanup, deduplicated by Set
  const masksToClose = new Set<MPMask>();

  if (result.categoryMask) {
    masksToClose.add(result.categoryMask);
  }

  if (result.confidenceMasks && Array.isArray(result.confidenceMasks)) {
    for (const mask of result.confidenceMasks) {
      if (mask) masksToClose.add(mask);
    }
  }

  let geometry: HairGeometry = { ...INVALID_GEOMETRY };

  try {
    const targetMask = result.categoryMask;

    if (targetMask) {
      let maskData: Uint8Array | null = null;

      // We borrow the bytes synchronously. Since extractHairGeometry is synchronous
      // and does not retain the buffer, this is safe and avoids a full array copy.
      // Genuine adapter errors (e.g. WASM faults) thrown here will propagate.
      if (typeof targetMask.getAsUint8Array === "function") {
        maskData = targetMask.getAsUint8Array();
      }

      if (maskData) {
        geometry = extractHairGeometry(
          maskData,
          targetMask.width,
          targetMask.height,
          {
            hairCategoryValue: options?.hairCategoryValue ?? 1,
            minValidPixels: options?.minValidPixels,
          },
        );
      }
    }
  } finally {
    // 2. Guarantee cleanup of all unique masks exactly once
    for (const mask of masksToClose) {
      if (typeof mask.close === "function") {
        try {
          mask.close();
        } catch (e) {
          // Ignore close errors to ensure we try closing the rest
        }
      }
    }
  }

  return geometry;
}
