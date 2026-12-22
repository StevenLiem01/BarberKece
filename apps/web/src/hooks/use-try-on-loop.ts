import { useEffect, useRef } from "react";
import { MediaPipeFaceTracker } from "../lib/cv/mediapipe-tracker";
import {
  extractPose,
  solveTransform,
  adaptTransformWithHairGeometry,
  inverseLetterboxHairGeometry,
  mirrorHairGeometryHorizontal,
  AssetCalibration,
  HairGeometry,
} from "@barberkece/core/try-on";
import { MEDIA_PIPE_LANDMARK_MAP } from "../lib/cv/landmark-map";
import { PoseSmoother } from "../lib/cv/pose-smoother";
import {
  PerformanceCollector,
  TryOnMetrics,
} from "../lib/cv/performance-collector";
import { calculateInferenceDimensions } from "../lib/cv/inference-dimensions";
import { TryOnController } from "../lib/cv/try-on-controller";

interface UseTryOnLoopProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  tracker: MediaPipeFaceTracker | null;
  controller: TryOnController | null;
  isActive: boolean;
  dummyAsset: HTMLImageElement | null;
  calibration: AssetCalibration;
  onTrackingStatusChange?: (status: "detected" | "lost") => void;
  onMetricsChange?: (metrics: TryOnMetrics) => void;
  sessionStartTime?: number | null;
}

const PROLONGED_TRACKING_LOSS_MS = 500;
const HAIR_SEGMENTATION_MIN_INTERVAL_MS = 500;

/**
 * EXPERIMENTAL SAFETY VALUE
 * Maximum consecutive runtime exceptions from hair segmentation before
 * disabling hair segmentation for the remainder of the current try-on session.
 */
export const HAIR_SEGMENTATION_MAX_CONSECUTIVE_FAILURES = 3;

/**
 * EXPERIMENTAL SAFETY VALUE
 * Maximum age (ms) for a HairGeometrySnapshot to be considered fresh for future consumers.
 */
export const HAIR_SEGMENTATION_MAX_SNAPSHOT_AGE_MS = 1500;

// EXPERIMENTAL BENCHMARK BASELINE
const HAIR_SEGMENTATION_INFERENCE_WIDTH = 256;
const HAIR_SEGMENTATION_INFERENCE_HEIGHT = 256;

export type HairSegmentationRuntimeStatus =
  "unavailable" | "healthy" | "degraded" | "disabled";

export interface HairSegmentationRuntimeHealth {
  status: HairSegmentationRuntimeStatus;
  consecutiveFailures: number;
  disabledForSession: boolean;
}

function createInitialSegmentationHealth(): HairSegmentationRuntimeHealth {
  return {
    status: "healthy",
    consecutiveFailures: 0,
    disabledForSession: false,
  };
}

function recordSegmentationSuccess(): HairSegmentationRuntimeHealth {
  return {
    status: "healthy",
    consecutiveFailures: 0,
    disabledForSession: false,
  };
}

function recordSegmentationFailure(
  current: HairSegmentationRuntimeHealth,
): HairSegmentationRuntimeHealth {
  const nextFailures = current.consecutiveFailures + 1;
  const shouldDisable =
    nextFailures >= HAIR_SEGMENTATION_MAX_CONSECUTIVE_FAILURES;

  return {
    status: shouldDisable ? "disabled" : "degraded",
    consecutiveFailures: nextFailures,
    disabledForSession: shouldDisable,
  };
}

/**
 * A temporal snapshot wrapping provider-neutral HairGeometry along with
 * timing metadata indicating when it was extracted and completed.
 * Kept in the web runtime layer as it contains orchestration metadata.
 *
 * COORDINATE-SPACE CONTRACT:
 * - `geometry` coordinates are normalized in the range [0, 1].
 * - The coordinate space is strictly the 256x256 letterboxed SEGMENTATION CANVAS,
 *   NOT the raw source video frame.
 * - Letterbox padding participates in that coordinate system (e.g. for a 1280x720
 *   source scaled to 256x144 and vertically centered, there is 56px top padding and
 *   56px bottom padding on the 256x256 canvas).
 * - Therefore, `geometry` coordinates do NOT map directly 1:1 to normalized source video space.
 * - Any future adaptive fitting or visual alignment MUST inverse-map and remove the
 *   letterbox transform (scale and padding offsets) before interpreting these coordinates
 *   in source-video or face-anchor coordinate space.
 *
 * FRESHNESS & HEALTH CONTRACT:
 * - On runtime segmentation exception or session-level disable, the previous snapshot
 *   is preserved internally and no synthetic geometry is fabricated.
 * - Any future consumer MUST evaluate snapshot age/freshness (`completedAtMs` /
 *   `sourceTimestampMs`) and current hair-segmentation runtime health before consuming
 *   potentially stale geometry.
 */
export interface HairGeometrySnapshot {
  /**
   * Hair geometry normalized in [0, 1] relative to the 256x256 letterboxed segmentation canvas.
   */
  geometry: HairGeometry;
  sourceTimestampMs: number;
  completedAtMs: number;
  /** Session identifier that produced this snapshot (prevents cross-session stale reuse). */
  sessionId: number;
  /** Source video dimensions at the time of segmentation (for inverse letterbox mapping). */
  sourceWidth: number;
  sourceHeight: number;
  /** Letterboxed segmentation canvas dimensions (currently 256x256). */
  canvasWidth: number;
  canvasHeight: number;
}

export type HairGeometryUsabilityReason =
  | "usable"
  | "no-snapshot"
  | "disabled"
  | "session-mismatch"
  | "stale"
  | "invalid-geometry";

export interface UsableHairGeometryResult {
  isUsable: boolean;
  reason: HairGeometryUsabilityReason;
  geometryAgeMs: number | null;
  /** Source-video normalized [0, 1] HairGeometry after inverse letterbox mapping, or null if unusable. */
  sourceGeometry: HairGeometry | null;
}

/**
 * Pure freshness, session, health, and inverse-letterbox evaluation contract
 * for future adaptive-fitting consumers of HairGeometrySnapshot.
 */
export function evaluateHairGeometrySnapshot(
  snapshot: HairGeometrySnapshot | null,
  health: HairSegmentationRuntimeHealth,
  currentSessionId: number,
  nowMs: number,
  maxAgeMs = HAIR_SEGMENTATION_MAX_SNAPSHOT_AGE_MS,
): UsableHairGeometryResult {
  const geometryAgeMs =
    snapshot && snapshot.sessionId === currentSessionId
      ? Math.max(0, nowMs - snapshot.completedAtMs)
      : null;

  if (health.disabledForSession) {
    return {
      isUsable: false,
      reason: "disabled",
      geometryAgeMs,
      sourceGeometry: null,
    };
  }

  if (!snapshot) {
    return {
      isUsable: false,
      reason: "no-snapshot",
      geometryAgeMs: null,
      sourceGeometry: null,
    };
  }

  if (snapshot.sessionId !== currentSessionId) {
    return {
      isUsable: false,
      reason: "session-mismatch",
      geometryAgeMs: null,
      sourceGeometry: null,
    };
  }

  const ageMs = Math.max(0, nowMs - snapshot.completedAtMs);
  if (ageMs > maxAgeMs) {
    return {
      isUsable: false,
      reason: "stale",
      geometryAgeMs: ageMs,
      sourceGeometry: null,
    };
  }

  if (!snapshot.geometry.isValid) {
    return {
      isUsable: false,
      reason: "invalid-geometry",
      geometryAgeMs: ageMs,
      sourceGeometry: null,
    };
  }

  const sourceGeometry = inverseLetterboxHairGeometry(snapshot.geometry, {
    sourceWidth: snapshot.sourceWidth,
    sourceHeight: snapshot.sourceHeight,
    canvasWidth: snapshot.canvasWidth,
    canvasHeight: snapshot.canvasHeight,
  });

  if (!sourceGeometry.isValid) {
    return {
      isUsable: false,
      reason: "invalid-geometry",
      geometryAgeMs: ageMs,
      sourceGeometry: null,
    };
  }

  return {
    isUsable: true,
    reason: "usable",
    geometryAgeMs: ageMs,
    sourceGeometry,
  };
}

export function useTryOnLoop({
  videoRef,
  canvasRef,
  tracker,
  controller,
  isActive,
  dummyAsset,
  calibration,
  onTrackingStatusChange,
  onMetricsChange,
  sessionStartTime,
}: UseTryOnLoopProps) {
  const rafId = useRef<number | null>(null);
  const wasFaceDetected = useRef<boolean>(false);

  const smoother = useRef(new PoseSmoother());
  const collector = useRef(new PerformanceCollector());
  const faceLostTime = useRef<number | null>(null);
  const inferenceCanvas = useRef<HTMLCanvasElement | null>(null);

  const segmentationCanvas = useRef<HTMLCanvasElement | null>(null);

  const lastSegmentationTimeMs = useRef<number>(0);
  const latestSnapshot = useRef<HairGeometrySnapshot | null>(null);
  const sessionIdRef = useRef<number>(0);
  const segmentationHealth = useRef<HairSegmentationRuntimeHealth>(
    createInitialSegmentationHealth(),
  );
  const activeSessionRef = useRef<{
    isActive: boolean;
    controller: TryOnController | null;
    tracker: MediaPipeFaceTracker | null;
    sessionStartTime: number | null | undefined;
  }>({
    isActive: false,
    controller: null,
    tracker: null,
    sessionStartTime: undefined,
  });

  useEffect(() => {
    if (
      !isActive ||
      !tracker ||
      !videoRef.current ||
      !canvasRef.current ||
      !dummyAsset
    ) {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }
      if (!isActive || !tracker) {
        activeSessionRef.current = {
          isActive: false,
          controller: null,
          tracker: null,
          sessionStartTime: undefined,
        };
        segmentationHealth.current = createInitialSegmentationHealth();
        lastSegmentationTimeMs.current = 0;
      }
      return;
    }

    const prevSession = activeSessionRef.current;
    const isNewSession =
      !prevSession.isActive ||
      prevSession.controller !== controller ||
      prevSession.tracker !== tracker ||
      prevSession.sessionStartTime !== sessionStartTime;

    if (isNewSession) {
      sessionIdRef.current += 1;
      activeSessionRef.current = {
        isActive: true,
        controller,
        tracker,
        sessionStartTime,
      };
      segmentationHealth.current = createInitialSegmentationHealth();
      lastSegmentationTimeMs.current = 0;
    }

    // New session initialized
    smoother.current.reset();
    collector.current.startSession(sessionStartTime ?? performance.now());
    wasFaceDetected.current = false;
    faceLostTime.current = null;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    if (!inferenceCanvas.current) {
      inferenceCanvas.current = document.createElement("canvas");
    }
    const infCanvas = inferenceCanvas.current;
    const infCtx = infCanvas.getContext("2d", { willReadFrequently: true });

    const loop = (timestamp: number) => {
      // Keep canvas size synced with video
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        if (
          canvas.width !== video.videoWidth ||
          canvas.height !== video.videoHeight
        ) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        const targetDims = calculateInferenceDimensions(
          video.videoWidth,
          video.videoHeight,
        );
        if (
          targetDims.width > 0 &&
          targetDims.height > 0 &&
          (infCanvas.width !== targetDims.width ||
            infCanvas.height !== targetDims.height)
        ) {
          infCanvas.width = targetDims.width;
          infCanvas.height = targetDims.height;
        }
      }

      const cw = canvas.width;
      const ch = canvas.height;

      // Draw video frame
      if (video.readyState >= 2 && cw > 0 && ch > 0) {
        const startProcessingTs = performance.now();

        // 3. video Canvas2D draw (mirrored for user-facing camera)
        const t0_videoDraw = performance.now();
        ctx.clearRect(0, 0, cw, ch);

        ctx.save();
        ctx.translate(cw, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, cw, ch);
        ctx.restore();
        const t1_videoDraw = performance.now();
        const videoDrawMs = t1_videoDraw - t0_videoDraw;

        // 2. detectForVideo / MediaPipe inference
        let inferenceSource: HTMLVideoElement | HTMLCanvasElement = video;
        let actualInferenceWidth = video.videoWidth;
        let actualInferenceHeight = video.videoHeight;

        if (infCtx && infCanvas.width > 0 && infCanvas.height > 0) {
          infCtx.drawImage(video, 0, 0, infCanvas.width, infCanvas.height);
          inferenceSource = infCanvas;
          actualInferenceWidth = infCanvas.width;
          actualInferenceHeight = infCanvas.height;
        }

        // 2b. Synchronous Hair Segmentation (Throttled + Runtime Failure Policy)
        let segmentationMs: number | undefined;
        const health = segmentationHealth.current;
        if (!health.disabledForSession) {
          const segmenter = controller?.getSegmenter() ?? null;
          if (!segmenter) {
            health.status = "unavailable";
          } else {
            if (health.status === "unavailable") {
              health.status =
                health.consecutiveFailures > 0 ? "degraded" : "healthy";
            }

            if (
              performance.now() - lastSegmentationTimeMs.current >=
              HAIR_SEGMENTATION_MIN_INTERVAL_MS
            ) {
              try {
                if (!segmentationCanvas.current) {
                  const c = document.createElement("canvas");
                  c.width = HAIR_SEGMENTATION_INFERENCE_WIDTH;
                  c.height = HAIR_SEGMENTATION_INFERENCE_HEIGHT;
                  segmentationCanvas.current = c;
                }
                const segCanvas = segmentationCanvas.current;
                const segCtx = segCanvas.getContext("2d", {
                  willReadFrequently: true,
                });

                if (segCtx) {
                  // Policy: Letterbox/pad while preserving aspect ratio.
                  // This preserves useful hair geometry without distortion, keeping mapping semantics clear.
                  const vW = video.videoWidth;
                  const vH = video.videoHeight;
                  const scale = Math.min(
                    HAIR_SEGMENTATION_INFERENCE_WIDTH / vW,
                    HAIR_SEGMENTATION_INFERENCE_HEIGHT / vH,
                  );
                  const dW = vW * scale;
                  const dH = vH * scale;
                  const dx = (HAIR_SEGMENTATION_INFERENCE_WIDTH - dW) / 2;
                  const dy = (HAIR_SEGMENTATION_INFERENCE_HEIGHT - dH) / 2;

                  segCtx.fillStyle = "black";
                  segCtx.fillRect(
                    0,
                    0,
                    HAIR_SEGMENTATION_INFERENCE_WIDTH,
                    HAIR_SEGMENTATION_INFERENCE_HEIGHT,
                  );
                  segCtx.drawImage(video, dx, dy, dW, dH);

                  const t0_seg = performance.now();
                  const geometry = segmenter.segmentForVideo(
                    segCanvas,
                    timestamp,
                  );
                  const completedAtMs = performance.now();
                  segmentationMs = Math.max(0, completedAtMs - t0_seg);

                  // Successful execution (including geometry.isValid === false)
                  // resets the consecutive runtime failure counter.
                  segmentationHealth.current = recordSegmentationSuccess();

                  if (geometry) {
                    latestSnapshot.current = {
                      geometry,
                      sourceTimestampMs: timestamp,
                      completedAtMs,
                      sessionId: sessionIdRef.current,
                      sourceWidth: vW,
                      sourceHeight: vH,
                      canvasWidth: HAIR_SEGMENTATION_INFERENCE_WIDTH,
                      canvasHeight: HAIR_SEGMENTATION_INFERENCE_HEIGHT,
                    };
                  }
                }
              } catch (err) {
                console.error("TryOnLoop: Non-fatal segmentation error:", err);
                const nextHealth = recordSegmentationFailure(
                  segmentationHealth.current,
                );
                segmentationHealth.current = nextHealth;

                if (nextHealth.disabledForSession) {
                  console.warn(
                    `TryOnLoop: Hair segmentation disabled for the remainder of this session after ${HAIR_SEGMENTATION_MAX_CONSECUTIVE_FAILURES} consecutive runtime failures; continuing in landmark-only mode.`,
                  );
                }
              } finally {
                // Documenting why interval is based on completion:
                // Updating the last segmentation time AFTER completion avoids immediate
                // back-to-back blocking (catch-up bursts) if the main thread was delayed.
                lastSegmentationTimeMs.current = performance.now();
              }
            }
          }
        }

        const t0_infer = performance.now();
        const result = tracker.detectForVideo(inferenceSource, timestamp);
        const t1_infer = performance.now();
        const inferenceMs = t1_infer - t0_infer;

        const landmarks = result?.landmarks;
        const hasFace = !!(landmarks && landmarks.length > 0);

        if (hasFace !== wasFaceDetected.current) {
          wasFaceDetected.current = hasFace;
          if (onTrackingStatusChange) {
            onTrackingStatusChange(hasFace ? "detected" : "lost");
          }
          if (!hasFace) {
            faceLostTime.current = performance.now();
          } else {
            // Reacquired face
            if (
              faceLostTime.current !== null &&
              performance.now() - faceLostTime.current >
                PROLONGED_TRACKING_LOSS_MS
            ) {
              smoother.current.reset();
            }
            faceLostTime.current = null;
          }
        }

        if (hasFace && landmarks) {
          // 3. pose estimation + One Euro smoothing + transform solving
          const t0_pose = performance.now();
          const rawPose = extractPose(
            landmarks,
            MEDIA_PIPE_LANDMARK_MAP,
            cw,
            ch,
          );

          if (rawPose) {
            // Since we mirrored the video drawing, we need to apply mirroring to the pose anchor
            rawPose.anchor.x = 1 - rawPose.anchor.x;
            // Roll needs to be inverted for mirrored view
            rawPose.roll = -rawPose.roll;

            // Apply 1 Euro Filter
            const pose = smoother.current.smooth(rawPose, performance.now());

            const baseTransform = solveTransform(pose, calibration, cw, ch);
            let transform = baseTransform;
            if (baseTransform) {
              const evaluated = evaluateHairGeometrySnapshot(
                latestSnapshot.current,
                segmentationHealth.current,
                sessionIdRef.current,
                performance.now(),
              );
              if (evaluated.isUsable && evaluated.sourceGeometry) {
                const mirroredHair = mirrorHairGeometryHorizontal(
                  evaluated.sourceGeometry,
                );
                transform = adaptTransformWithHairGeometry(
                  baseTransform,
                  mirroredHair,
                  cw,
                  ch,
                );
              }
            }
            const t1_pose = performance.now();
            const poseMs = t1_pose - t0_pose;

            // 4. hairstyle overlay Canvas2D draw
            let overlayDrawMs = 0;
            if (transform) {
              const t0_overlay = performance.now();
              ctx.save();
              ctx.translate(transform.translationX, transform.translationY);
              // Translate to center of asset to rotate and scale
              const scaledWidth = transform.width;
              const scaledHeight = transform.height;
              ctx.translate(scaledWidth / 2, scaledHeight / 2);
              ctx.rotate(transform.rotation);
              ctx.translate(-scaledWidth / 2, -scaledHeight / 2);

              ctx.drawImage(dummyAsset, 0, 0, scaledWidth, scaledHeight);
              ctx.restore();
              const t1_overlay = performance.now();
              overlayDrawMs = t1_overlay - t0_overlay;
            }

            // 5. total processed-frame time
            const endRenderTs = performance.now();

            // 6. actual video dimensions, inference dimensions, and segmentation telemetry
            const currentSnap = latestSnapshot.current;
            const geometryAgeMs =
              currentSnap && currentSnap.sessionId === sessionIdRef.current
                ? Math.max(0, endRenderTs - currentSnap.completedAtMs)
                : null;

            collector.current.trackFrame(startProcessingTs, endRenderTs, {
              inferenceMs,
              poseMs,
              videoDrawMs,
              overlayDrawMs,
              videoWidth: actualInferenceWidth,
              videoHeight: actualInferenceHeight,
              segmentationMs,
              geometryAgeMs,
            });

            if (onMetricsChange && collector.current.shouldEmit(endRenderTs)) {
              onMetricsChange(collector.current.getMetrics());
            }
          }
        }
      }

      rafId.current = requestAnimationFrame(loop);
    };

    rafId.current = requestAnimationFrame(loop);

    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }
    };
  }, [
    isActive,
    tracker,
    controller,
    videoRef,
    canvasRef,
    dummyAsset,
    calibration,
    onTrackingStatusChange,
    onMetricsChange,
    sessionStartTime,
  ]);
}
