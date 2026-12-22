import {
  AffineTransform,
  AssetCalibration,
  HairGeometry,
  Pose,
} from "./types.js";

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

export interface AdaptiveFittingOptions {
  /** Minimum clamped width scale ratio relative to landmark transform. Experimental default: 0.85. */
  minWidthScale?: number;
  /** Maximum clamped width scale ratio relative to landmark transform. Experimental default: 1.25. */
  maxWidthScale?: number;
  /** Blend factor [0, 1] for width scale refinement. Experimental default: 0.35. */
  widthBlend?: number;
  /** Maximum horizontal shift as a fraction of base width. Experimental default: 0.15. */
  maxShiftXRatio?: number;
  /** Maximum vertical crown shift as a fraction of base height. Experimental default: 0.15. */
  maxShiftYRatio?: number;
  /** Blend factor [0, 1] for horizontal/vertical position refinement. Experimental default: 0.35. */
  positionBlend?: number;
}

const DEFAULT_ADAPTIVE_FITTING: Required<AdaptiveFittingOptions> = {
  minWidthScale: 0.85,
  maxWidthScale: 1.25,
  widthBlend: 0.35,
  maxShiftXRatio: 0.15,
  maxShiftYRatio: 0.15,
  positionBlend: 0.35,
};

function clampRange(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Refines a landmark-derived AffineTransform using normalized HairGeometry
 * (already inverse-letterboxed and aligned to the target canvas coordinate space).
 *
 * Face-landmark transform remains the primary anchor; all hair-geometry adjustments
 * are conservatively clamped and blended so noisy/outlier masks cannot displace
 * or distort the hairstyle overlay. Returns `baseTransform` unchanged whenever
 * `hairGeometry` is null or invalid (graceful landmark-only fallback).
 */
export function adaptTransformWithHairGeometry(
  baseTransform: AffineTransform,
  hairGeometry: HairGeometry | null | undefined,
  canvasWidth: number,
  canvasHeight: number,
  options?: AdaptiveFittingOptions,
): AffineTransform {
  if (
    !hairGeometry ||
    !hairGeometry.isValid ||
    !Number.isFinite(canvasWidth) ||
    canvasWidth <= 0 ||
    !Number.isFinite(canvasHeight) ||
    canvasHeight <= 0 ||
    !Number.isFinite(baseTransform.width) ||
    baseTransform.width <= 0 ||
    !Number.isFinite(baseTransform.height) ||
    baseTransform.height <= 0
  ) {
    return baseTransform;
  }

  if (
    !Number.isFinite(hairGeometry.leftX) ||
    !Number.isFinite(hairGeometry.rightX) ||
    !Number.isFinite(hairGeometry.topY) ||
    !Number.isFinite(hairGeometry.bottomY) ||
    !Number.isFinite(hairGeometry.centroidX) ||
    !Number.isFinite(hairGeometry.centroidY)
  ) {
    return baseTransform;
  }

  const hairLeftPx = hairGeometry.leftX * canvasWidth;
  const hairRightPx = hairGeometry.rightX * canvasWidth;
  const hairTopPx = hairGeometry.topY * canvasHeight;
  const hairBottomPx = hairGeometry.bottomY * canvasHeight;
  const hairWidthPx = hairRightPx - hairLeftPx;

  if (hairWidthPx <= 0 || hairBottomPx <= hairTopPx) {
    return baseTransform;
  }

  const cfg = {
    minWidthScale:
      options?.minWidthScale ?? DEFAULT_ADAPTIVE_FITTING.minWidthScale,
    maxWidthScale:
      options?.maxWidthScale ?? DEFAULT_ADAPTIVE_FITTING.maxWidthScale,
    widthBlend: options?.widthBlend ?? DEFAULT_ADAPTIVE_FITTING.widthBlend,
    maxShiftXRatio:
      options?.maxShiftXRatio ?? DEFAULT_ADAPTIVE_FITTING.maxShiftXRatio,
    maxShiftYRatio:
      options?.maxShiftYRatio ?? DEFAULT_ADAPTIVE_FITTING.maxShiftYRatio,
    positionBlend:
      options?.positionBlend ?? DEFAULT_ADAPTIVE_FITTING.positionBlend,
  };

  // 1. Bounded uniform scale refinement (preserves 2D hairstyle aspect ratio)
  const rawWidthScale = hairWidthPx / baseTransform.width;
  const clampedScale = clampRange(
    rawWidthScale,
    cfg.minWidthScale,
    cfg.maxWidthScale,
  );
  const blendedScale = 1 + (clampedScale - 1) * cfg.widthBlend;
  const adaptedWidth = baseTransform.width * blendedScale;
  const adaptedHeight = baseTransform.height * blendedScale;

  // 2. Bounded horizontal centroid and top-crown vertical refinement
  const baseCenterX = baseTransform.translationX + baseTransform.width / 2;
  const baseCenterY = baseTransform.translationY + baseTransform.height / 2;

  const hairCenterX = hairGeometry.centroidX * canvasWidth;
  const maxShiftX = cfg.maxShiftXRatio * baseTransform.width;
  const rawDx = hairCenterX - baseCenterX;
  const dx = clampRange(rawDx, -maxShiftX, maxShiftX) * cfg.positionBlend;

  const baseTopY = baseCenterY - adaptedHeight / 2;
  const maxShiftY = cfg.maxShiftYRatio * baseTransform.height;
  const rawDy = hairTopPx - baseTopY;
  const dy = clampRange(rawDy, -maxShiftY, maxShiftY) * cfg.positionBlend;

  const translationX = baseCenterX + dx - adaptedWidth / 2;
  const translationY = baseCenterY + dy - adaptedHeight / 2;

  if (
    !Number.isFinite(translationX) ||
    !Number.isFinite(translationY) ||
    !Number.isFinite(adaptedWidth) ||
    !Number.isFinite(adaptedHeight)
  ) {
    return baseTransform;
  }

  return {
    translationX,
    translationY,
    width: adaptedWidth,
    height: adaptedHeight,
    rotation: baseTransform.rotation,
  };
}
