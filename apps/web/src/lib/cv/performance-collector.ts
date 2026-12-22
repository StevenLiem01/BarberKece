export interface FrameTimingBreakdown {
  inferenceMs: number;
  poseMs: number;
  videoDrawMs: number;
  overlayDrawMs: number;
  totalFrameMs: number;
  videoWidth: number;
  videoHeight: number;
  /** Rolling average hair segmentation inference time (ms) across frames where segmentation ran; null if none ran in window. */
  segmentationMs?: number | null;
  /** Age (ms) of the latest current-session hair geometry snapshot at render time; null if unavailable. */
  geometryAgeMs?: number | null;
}

export interface FrameTimingInput {
  inferenceMs: number;
  poseMs: number;
  videoDrawMs: number;
  overlayDrawMs: number;
  videoWidth: number;
  videoHeight: number;
  segmentationMs?: number;
  geometryAgeMs?: number | null;
}

export interface TryOnMetrics {
  fps: number;
  latencyMs: number;
  timeToFirstFrameMs: number | null;
  profile?: FrameTimingBreakdown;
}

export interface PerformanceCollectorOptions {
  fpsWindowMs?: number;
  emitIntervalMs?: number;
}

export class PerformanceCollector {
  private fpsWindowMs: number;
  private emitIntervalMs: number;

  private frameTimestamps: number[] = [];
  private latencySamples: number[] = [];
  private profileSamples: {
    inferenceMs: number;
    poseMs: number;
    videoDrawMs: number;
    overlayDrawMs: number;
    totalFrameMs: number;
    segmentationMs?: number;
  }[] = [];
  private lastVideoWidth = 0;
  private lastVideoHeight = 0;
  private lastGeometryAgeMs: number | null = null;

  private sessionStartTime: number | null = null;
  private timeToFirstFrameMs: number | null = null;
  private lastEmitTime = 0;

  private currentFps = 0;
  private currentLatency = 0;

  constructor(options: PerformanceCollectorOptions = {}) {
    this.fpsWindowMs = options.fpsWindowMs ?? 1000;
    this.emitIntervalMs = options.emitIntervalMs ?? 500;
  }

  startSession(timestamp: number): void {
    this.sessionStartTime = timestamp;
    this.timeToFirstFrameMs = null;
    this.frameTimestamps = [];
    this.latencySamples = [];
    this.profileSamples = [];
    this.lastVideoWidth = 0;
    this.lastVideoHeight = 0;
    this.lastGeometryAgeMs = null;
    this.currentFps = 0;
    this.currentLatency = 0;
    this.lastEmitTime = timestamp;
  }

  trackFrame(
    startProcessingTs: number,
    endRenderTs: number,
    profileInput?: FrameTimingInput,
  ): void {
    // Record TTFF on the very first successful frame of the session
    if (this.sessionStartTime !== null && this.timeToFirstFrameMs === null) {
      this.timeToFirstFrameMs = Math.max(
        0,
        endRenderTs - this.sessionStartTime,
      );
    }

    const latency = Math.max(0, endRenderTs - startProcessingTs);

    this.frameTimestamps.push(endRenderTs);
    this.latencySamples.push(latency);

    if (profileInput) {
      this.lastVideoWidth = profileInput.videoWidth;
      this.lastVideoHeight = profileInput.videoHeight;
      if (profileInput.geometryAgeMs !== undefined) {
        this.lastGeometryAgeMs = profileInput.geometryAgeMs;
      }
      this.profileSamples.push({
        inferenceMs: profileInput.inferenceMs,
        poseMs: profileInput.poseMs,
        videoDrawMs: profileInput.videoDrawMs,
        overlayDrawMs: profileInput.overlayDrawMs,
        totalFrameMs: latency,
        segmentationMs: profileInput.segmentationMs,
      });
    }

    // Evict old frames outside the FPS window
    const windowStart = endRenderTs - this.fpsWindowMs;

    let dropCount = 0;
    while (
      dropCount < this.frameTimestamps.length &&
      this.frameTimestamps[dropCount] <= windowStart
    ) {
      dropCount++;
    }

    if (dropCount > 0) {
      this.frameTimestamps.splice(0, dropCount);
      this.latencySamples.splice(0, dropCount);
      if (this.profileSamples.length > 0) {
        this.profileSamples.splice(
          0,
          Math.min(dropCount, this.profileSamples.length),
        );
      }
    }

    // Calculate current metrics based on the window
    this.currentFps = this.frameTimestamps.length; // Number of frames in the 1-second window

    if (this.latencySamples.length > 0) {
      const sum = this.latencySamples.reduce((a, b) => a + b, 0);
      this.currentLatency = sum / this.latencySamples.length;
    } else {
      this.currentLatency = 0;
    }
  }

  shouldEmit(timestamp: number): boolean {
    if (timestamp - this.lastEmitTime >= this.emitIntervalMs) {
      this.lastEmitTime = timestamp;
      return true;
    }
    return false;
  }

  getMetrics(): TryOnMetrics {
    let profile: FrameTimingBreakdown | undefined;
    const sampleCount = this.profileSamples.length;
    if (sampleCount > 0) {
      let sumInference = 0;
      let sumPose = 0;
      let sumVideoDraw = 0;
      let sumOverlayDraw = 0;
      let sumTotalFrame = 0;
      let sumSegmentation = 0;
      let segmentationCount = 0;

      for (let i = 0; i < sampleCount; i++) {
        const s = this.profileSamples[i];
        sumInference += s.inferenceMs;
        sumPose += s.poseMs;
        sumVideoDraw += s.videoDrawMs;
        sumOverlayDraw += s.overlayDrawMs;
        sumTotalFrame += s.totalFrameMs;
        if (s.segmentationMs !== undefined) {
          sumSegmentation += s.segmentationMs;
          segmentationCount++;
        }
      }

      profile = {
        inferenceMs: sumInference / sampleCount,
        poseMs: sumPose / sampleCount,
        videoDrawMs: sumVideoDraw / sampleCount,
        overlayDrawMs: sumOverlayDraw / sampleCount,
        totalFrameMs: sumTotalFrame / sampleCount,
        videoWidth: this.lastVideoWidth,
        videoHeight: this.lastVideoHeight,
        segmentationMs:
          segmentationCount > 0 ? sumSegmentation / segmentationCount : null,
        geometryAgeMs: this.lastGeometryAgeMs,
      };
    }

    return {
      fps: this.currentFps,
      latencyMs: this.currentLatency,
      timeToFirstFrameMs: this.timeToFirstFrameMs,
      profile,
    };
  }
}
