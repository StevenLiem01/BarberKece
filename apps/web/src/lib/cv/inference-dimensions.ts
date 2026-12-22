export const TARGET_INFERENCE_WIDTH = 360;

export interface InferenceDimensions {
  width: number;
  height: number;
}

/**
 * Calculates inference dimensions with a fixed target width while strictly
 * preserving the source aspect ratio:
 *   height = Math.round(sourceHeight * (targetWidth / sourceWidth))
 */
export function calculateInferenceDimensions(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number = TARGET_INFERENCE_WIDTH,
): InferenceDimensions {
  if (sourceWidth <= 0 || sourceHeight <= 0 || targetWidth <= 0) {
    return { width: 0, height: 0 };
  }

  const height = Math.round(sourceHeight * (targetWidth / sourceWidth));
  return {
    width: targetWidth,
    height,
  };
}
