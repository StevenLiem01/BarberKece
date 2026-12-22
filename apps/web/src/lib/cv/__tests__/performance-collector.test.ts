import { describe, it, expect, beforeEach } from "vitest";
import { PerformanceCollector } from "../performance-collector";

describe("PerformanceCollector", () => {
  let collector: PerformanceCollector;

  beforeEach(() => {
    // 1000ms window, emit every 500ms
    collector = new PerformanceCollector({
      fpsWindowMs: 1000,
      emitIntervalMs: 500,
    });
  });

  it("should calculate TTFF on the first tracked frame and preserve it", () => {
    collector.startSession(1000); // Session starts at 1000

    // First frame processed from 1100 to 1150
    collector.trackFrame(1100, 1150);

    let metrics = collector.getMetrics();
    expect(metrics.timeToFirstFrameMs).toBe(150); // 1150 - 1000

    // Second frame processed from 1200 to 1250
    collector.trackFrame(1200, 1250);

    metrics = collector.getMetrics();
    expect(metrics.timeToFirstFrameMs).toBe(150); // TTFF should not change
  });

  it("should reset TTFF when a new session starts", () => {
    collector.startSession(1000);
    collector.trackFrame(1100, 1150);
    expect(collector.getMetrics().timeToFirstFrameMs).toBe(150);

    // New session starts at 2000
    collector.startSession(2000);
    expect(collector.getMetrics().timeToFirstFrameMs).toBeNull();

    collector.trackFrame(2200, 2220);
    expect(collector.getMetrics().timeToFirstFrameMs).toBe(220);
  });

  it("should calculate FPS and average latency within the window", () => {
    collector.startSession(0);

    // Track 10 frames, 50ms apart, each taking 10ms to process
    for (let i = 1; i <= 10; i++) {
      const startTs = i * 50;
      const endTs = startTs + 10;
      collector.trackFrame(startTs, endTs);
    }

    const metrics = collector.getMetrics();
    expect(metrics.fps).toBe(10);
    expect(metrics.latencyMs).toBe(10);
  });

  it("should evict frames outside the FPS window", () => {
    collector.startSession(0);

    // Frame at 100
    collector.trackFrame(100, 120);
    expect(collector.getMetrics().fps).toBe(1);

    // Frame at 1200. The frame at 120 is > 1000ms old, so it should be evicted.
    collector.trackFrame(1200, 1220);
    expect(collector.getMetrics().fps).toBe(1); // Only the new frame is counted
  });

  it("should throttle emissions based on emitInterval", () => {
    collector.startSession(1000); // lastEmitTime = 1000

    expect(collector.shouldEmit(1100)).toBe(false); // 100ms passed, interval is 500
    expect(collector.shouldEmit(1499)).toBe(false);
    expect(collector.shouldEmit(1500)).toBe(true); // 500ms passed, returns true and updates lastEmitTime to 1500
    expect(collector.shouldEmit(1600)).toBe(false); // only 100ms since last emit
    expect(collector.shouldEmit(2000)).toBe(true); // another 500ms passed
  });

  it("should compute rolling averages of frame timing breakdown and report video resolution", () => {
    collector.startSession(0);

    collector.trackFrame(100, 150, {
      inferenceMs: 20,
      poseMs: 10,
      videoDrawMs: 5,
      overlayDrawMs: 5,
      videoWidth: 1280,
      videoHeight: 720,
    });

    collector.trackFrame(150, 220, {
      inferenceMs: 30,
      poseMs: 20,
      videoDrawMs: 5,
      overlayDrawMs: 5,
      videoWidth: 1280,
      videoHeight: 720,
    });

    const metrics = collector.getMetrics();
    expect(metrics.fps).toBe(2);
    expect(metrics.latencyMs).toBe(60);
    expect(metrics.profile).toBeDefined();
    expect(metrics.profile?.inferenceMs).toBe(25);
    expect(metrics.profile?.poseMs).toBe(15);
    expect(metrics.profile?.videoDrawMs).toBe(5);
    expect(metrics.profile?.overlayDrawMs).toBe(5);
    expect(metrics.profile?.totalFrameMs).toBe(60);
    expect(metrics.profile?.videoWidth).toBe(1280);
    expect(metrics.profile?.videoHeight).toBe(720);
  });

  it("should evict profile samples outside the FPS window", () => {
    collector.startSession(0);

    collector.trackFrame(100, 150, {
      inferenceMs: 10,
      poseMs: 10,
      videoDrawMs: 10,
      overlayDrawMs: 10,
      videoWidth: 720,
      videoHeight: 1280,
    });

    // Frame at 1300 (> 1000ms after frame 1)
    collector.trackFrame(1250, 1300, {
      inferenceMs: 40,
      poseMs: 2,
      videoDrawMs: 5,
      overlayDrawMs: 3,
      videoWidth: 720,
      videoHeight: 1280,
    });

    const metrics = collector.getMetrics();
    expect(metrics.fps).toBe(1);
    expect(metrics.profile?.inferenceMs).toBe(40);
    expect(metrics.profile?.poseMs).toBe(2);
  });

  it("should reset profile samples when starting a new session", () => {
    collector.startSession(0);
    collector.trackFrame(100, 150, {
      inferenceMs: 20,
      poseMs: 10,
      videoDrawMs: 15,
      overlayDrawMs: 5,
      videoWidth: 720,
      videoHeight: 1280,
    });
    expect(collector.getMetrics().profile).toBeDefined();

    collector.startSession(1000);
    expect(collector.getMetrics().profile).toBeUndefined();
  });
});
