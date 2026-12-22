import { AffineTransform, AssetCalibration, Pose } from "./types.js";

/**
 * Computes an AffineTransform to place an asset correctly on a canvas
 * based on the provided Pose and AssetCalibration.
 *
 * @param pose The facial pose containing anchor, scale, and roll.
 * @param calibration The baseline dimensions and offset configuration of the asset.
 * @param canvasWidth The width of the target drawing area (used to resolve normalized coordinates).
 * @param canvasHeight The height of the target drawing area.
 * @returns The AffineTransform containing translation, scale, and rotation, or null if geometry is invalid.
 */
export function solveTransform(
  pose: Pose,
  calibration: AssetCalibration,
  canvasWidth: number,
  canvasHeight: number,
): AffineTransform | null {
  if (
    !pose ||
    !calibration ||
    !Number.isFinite(canvasWidth) ||
    canvasWidth <= 0 ||
    !Number.isFinite(canvasHeight) ||
    canvasHeight <= 0
  ) {
    return null;
  }

  if (
    !pose.anchor ||
    !Number.isFinite(pose.anchor.x) ||
    !Number.isFinite(pose.anchor.y) ||
    (pose.anchor.z !== undefined && !Number.isFinite(pose.anchor.z)) ||
    !Number.isFinite(pose.eyeDistancePx) ||
    pose.eyeDistancePx <= 0 ||
    !Number.isFinite(pose.roll)
  ) {
    return null;
  }

  if (
    !Number.isFinite(calibration.widthMultiplier) ||
    calibration.widthMultiplier <= 0 ||
    !Number.isFinite(calibration.heightMultiplier) ||
    calibration.heightMultiplier <= 0 ||
    (calibration.anchorOffsetX !== undefined &&
      !Number.isFinite(calibration.anchorOffsetX)) ||
    (calibration.anchorOffsetY !== undefined &&
      !Number.isFinite(calibration.anchorOffsetY))
  ) {
    return null;
  }

  // Convert normalized anchor to absolute pixel coordinates on the canvas
  const anchorPixelX = pose.anchor.x * canvasWidth;
  const anchorPixelY = pose.anchor.y * canvasHeight;

  // The final scaled dimensions are relative to the detected eye distance
  const scaledWidth = calibration.widthMultiplier * pose.eyeDistancePx;
  const scaledHeight = calibration.heightMultiplier * pose.eyeDistancePx;

  // Calculate the default center translation (placing the center of the asset at the anchor point)
  let translationX = anchorPixelX - scaledWidth / 2;
  let translationY = anchorPixelY - scaledHeight / 2;

  // Apply asset-specific offset if provided
  // These offsets are relative to the asset's size.
  // For example, if anchorOffsetX is 0.1, the anchor point is 10% to the right of the center.
  // So we must shift the asset 10% to the left.
  if (calibration.anchorOffsetX !== undefined) {
    translationX -= calibration.anchorOffsetX * scaledWidth;
  }

  if (calibration.anchorOffsetY !== undefined) {
    translationY -= calibration.anchorOffsetY * scaledHeight;
  }

  if (
    !Number.isFinite(translationX) ||
    !Number.isFinite(translationY) ||
    !Number.isFinite(scaledWidth) ||
    !Number.isFinite(scaledHeight) ||
    !Number.isFinite(pose.roll)
  ) {
    return null;
  }

  return {
    translationX,
    translationY,
    width: scaledWidth,
    height: scaledHeight,
    rotation: pose.roll, // Roll is already in radians
  };
}
