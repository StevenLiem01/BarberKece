import { LandmarkMap, NormalizedLandmark, Pose } from "./types.js";

/**
 * Extracts a Pose from a raw list of landmarks using the provided LandmarkMap.
 *
 * @param landmarks The raw array of landmarks (e.g. from FaceTracker result)
 * @param map Semantic mapping of indices
 * @returns The computed Pose, or null if required landmarks are missing/invalid.
 */
export function extractPose(
  landmarks: NormalizedLandmark[],
  map: LandmarkMap,
  canvasWidth: number,
  canvasHeight: number,
): Pose | null {
  if (!landmarks || landmarks.length === 0 || !map) {
    return null;
  }

  if (!Number.isInteger(map.leftEye) || !Number.isInteger(map.rightEye)) {
    return null;
  }

  const leftEye = landmarks[map.leftEye];
  const rightEye = landmarks[map.rightEye];

  if (!leftEye || !rightEye) {
    return null; // Required landmarks missing
  }

  // Validate that required coordinates and canvas dimensions are finite numbers
  if (
    !Number.isFinite(leftEye.x) ||
    !Number.isFinite(leftEye.y) ||
    !Number.isFinite(rightEye.x) ||
    !Number.isFinite(rightEye.y) ||
    !Number.isFinite(canvasWidth) ||
    canvasWidth <= 0 ||
    !Number.isFinite(canvasHeight) ||
    canvasHeight <= 0
  ) {
    return null;
  }

  // Validate optional z coordinates if present
  if (leftEye.z !== undefined && !Number.isFinite(leftEye.z)) {
    return null;
  }
  if (rightEye.z !== undefined && !Number.isFinite(rightEye.z)) {
    return null;
  }

  // Calculate distances in pixel space using canvas dimensions
  // This ensures mathematical consistency across different aspect ratios
  const dxPx = (rightEye.x - leftEye.x) * canvasWidth;
  const dyPx = (rightEye.y - leftEye.y) * canvasHeight;

  // Eye distance must be strictly finite and positive (rejects coincident/collapsed landmarks)
  const eyeDistancePx = Math.sqrt(dxPx * dxPx + dyPx * dyPx);
  if (!Number.isFinite(eyeDistancePx) || eyeDistancePx <= 0) {
    return null;
  }

  // Calculate roll in aspect-ratio-corrected pixel space
  const roll = Math.atan2(dyPx, dxPx);
  if (!Number.isFinite(roll)) {
    return null;
  }

  // Calculate anchor point (midpoint between left and right eye) in normalized space
  const anchor: NormalizedLandmark = {
    x: (leftEye.x + rightEye.x) / 2,
    y: (leftEye.y + rightEye.y) / 2,
  };

  if (leftEye.z !== undefined && rightEye.z !== undefined) {
    anchor.z = (leftEye.z + rightEye.z) / 2;
  }

  if (
    !Number.isFinite(anchor.x) ||
    !Number.isFinite(anchor.y) ||
    (anchor.z !== undefined && !Number.isFinite(anchor.z))
  ) {
    return null;
  }

  return {
    anchor,
    roll,
    eyeDistancePx,
  };
}
