export interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
}

export interface FaceDetectionResult {
  landmarks: NormalizedLandmark[];
  // Additional provider-neutral bounds can be added here if needed by the renderer later.
}

export interface Pose {
  /** The central normalized point (e.g., between the eyes or nose bridge) used for anchoring */
  anchor: NormalizedLandmark;
  /** Estimated physical distance between the eyes in pixels */
  eyeDistancePx: number;
  /** Angle of face tilt in the 2D plane (in radians) */
  roll: number;
}

/**
 * Map of semantic facial features to their landmark indices in a provider's mesh.
 * This keeps MediaPipe-specific indices out of the core calculation.
 */
export interface LandmarkMap {
  leftEye: number;
  rightEye: number;
  // Further features (like chin, noseTip) could be added here later if needed for advanced orientation/scale calibration.
}

export interface FaceTracker {
  initialize(): Promise<void>;
  close(): void;
  // Note: detect(image: unknown) is explicitly omitted from this pure boundary.
  // The tracker adapter implementation will type its own input mechanism.
}

export interface AffineTransform {
  translationX: number;
  translationY: number;
  width: number;
  height: number;
  rotation: number;
}

/** Calibration info for a specific virtual hairstyle asset */
export interface AssetCalibration {
  /** Dimensionless multiplier: the width of the hairstyle relative to the eye distance in pixel space */
  widthMultiplier: number;
  /** Dimensionless multiplier: the height of the hairstyle relative to the eye distance in pixel space */
  heightMultiplier: number;
  /** Optional offset from the asset's center to align with the face anchor (in normalized coordinates relative to asset size) */
  anchorOffsetX?: number;
  /** Optional offset from the asset's center to align with the face anchor (in normalized coordinates relative to asset size) */
  anchorOffsetY?: number;
}

/**
 * Provider-neutral geometric representation of a segmented hair region.
 * Coordinates are normalized [0.0, 1.0] relative to the image bounds.
 * Timestamp is intentionally omitted as it is temporal metadata, not pure geometry.
 */
export interface HairGeometry {
  /** The centroid X coordinate of the hair region in normalized space [0, 1] */
  centroidX: number;
  /** The centroid Y coordinate of the hair region in normalized space [0, 1] */
  centroidY: number;
  /** Normalized bounding box top extent [0, 1] */
  topY: number;
  /** Normalized bounding box bottom extent [0, 1] */
  bottomY: number;
  /** Normalized bounding box left extent [0, 1] */
  leftX: number;
  /** Normalized bounding box right extent [0, 1] */
  rightX: number;
  /**
   * Indicates if the geometry was successfully extracted and meets minimum validity rules.
   * If false, the bounding coordinates should be ignored.
   */
  isValid: boolean;
}
