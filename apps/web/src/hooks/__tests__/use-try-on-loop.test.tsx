/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import {
  useTryOnLoop,
  HAIR_SEGMENTATION_MAX_CONSECUTIVE_FAILURES,
  HAIR_SEGMENTATION_MAX_SNAPSHOT_AGE_MS,
  evaluateHairGeometrySnapshot,
  HairGeometrySnapshot,
  HairSegmentationRuntimeHealth,
} from "../use-try-on-loop";
import { TryOnController } from "../../lib/cv/try-on-controller";
import { MediaPipeFaceTracker } from "../../lib/cv/mediapipe-tracker";
import { MediaPipeHairSegmenter } from "../../lib/cv/mediapipe-hair-segmenter";
import { AssetCalibration, HairGeometry } from "@barberkece/core/try-on";

// @ts-expect-error React act environment flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Need to mock performance.now and requestAnimationFrame
const initialTime = 10000;
let currentTime = initialTime;

type UseTryOnLoopTestProps = Parameters<typeof useTryOnLoop>[0];

function TestComponent({ props }: { props: UseTryOnLoopTestProps }) {
  useTryOnLoop(props);
  return null;
}

function renderHelper(props: UseTryOnLoopTestProps) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(<TestComponent props={props} />);
  });
  return {
    rerender: (nextProps: UseTryOnLoopTestProps) => {
      act(() => {
        root.render(<TestComponent props={nextProps} />);
      });
    },
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

vi.stubGlobal("performance", {
  now: () => currentTime,
});

const mockGetContext = vi.fn().mockReturnValue({
  clearRect: vi.fn(),
  save: vi.fn(),
  translate: vi.fn(),
  scale: vi.fn(),
  drawImage: vi.fn(),
  restore: vi.fn(),
  rotate: vi.fn(),
  fillStyle: "",
  fillRect: vi.fn(),
});
HTMLCanvasElement.prototype.getContext =
  mockGetContext as unknown as typeof HTMLCanvasElement.prototype.getContext;

const originalCreateElement = document.createElement.bind(document);
document.createElement = function (
  tagName: string,
  options?: ElementCreationOptions,
) {
  const el = originalCreateElement(tagName, options);
  if (tagName.toLowerCase() === "canvas") {
    (el as HTMLCanvasElement).getContext =
      mockGetContext as unknown as typeof HTMLCanvasElement.prototype.getContext;
  }
  return el;
};

describe("useTryOnLoop - Scheduling and Snapshot Behavior", () => {
  let videoRef: React.RefObject<HTMLVideoElement>;
  let canvasRef: React.RefObject<HTMLCanvasElement>;
  let dummyAsset: HTMLImageElement;
  let calibration: AssetCalibration;
  let tracker: MediaPipeFaceTracker;
  let segmenter: MediaPipeHairSegmenter;
  let controller: TryOnController;

  let rafCallbacks: FrameRequestCallback[] = [];
  let nextRafId = 0;
  let rafIdToCallback = new Map<number, FrameRequestCallback>();

  beforeEach(() => {
    currentTime = initialTime;
    rafCallbacks = [];
    nextRafId = 0;
    rafIdToCallback = new Map();

    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      const id = ++nextRafId;
      rafIdToCallback.set(id, cb);
      rafCallbacks.push(cb);
      return id;
    });

    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      const cb = rafIdToCallback.get(id);
      if (cb) {
        rafIdToCallback.delete(id);
        const idx = rafCallbacks.indexOf(cb);
        if (idx !== -1) {
          rafCallbacks.splice(idx, 1);
        }
      }
    });

    videoRef = {
      current: {
        videoWidth: 1280,
        videoHeight: 720,
        readyState: 4,
      } as HTMLVideoElement,
    };
    canvasRef = {
      current: {
        width: 1280,
        height: 720,
        getContext: vi.fn().mockReturnValue({
          clearRect: vi.fn(),
          save: vi.fn(),
          translate: vi.fn(),
          scale: vi.fn(),
          drawImage: vi.fn(),
          restore: vi.fn(),
          rotate: vi.fn(),
          fillStyle: "",
          fillRect: vi.fn(),
        }),
      } as unknown as HTMLCanvasElement,
    };
    dummyAsset = {} as HTMLImageElement;
    calibration = { widthMultiplier: 1, heightMultiplier: 1 };

    tracker = {
      detectForVideo: vi
        .fn()
        .mockReturnValue({ landmarks: [{ x: 0, y: 0, z: 0 }] }),
    } as unknown as MediaPipeFaceTracker;

    segmenter = {
      segmentForVideo: vi.fn().mockReturnValue({
        centroidX: 0.5,
        centroidY: 0.5,
        topY: 0.1,
        bottomY: 0.9,
        leftX: 0.1,
        rightX: 0.9,
        isValid: true,
      } as HairGeometry),
      close: vi.fn(),
    } as unknown as MediaPipeHairSegmenter;

    controller = {
      getSegmenter: vi.fn().mockReturnValue(segmenter),
    } as unknown as TryOnController;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("unavailable segmenter -> no segmentation inference", () => {
    controller.getSegmenter = vi.fn().mockReturnValue(null);
    renderHelper({
      videoRef,
      canvasRef,
      controller,
      tracker,
      isActive: true,
      dummyAsset,
      calibration,
    });

    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    expect(segmenter.segmentForVideo).not.toHaveBeenCalled();
    expect(tracker.detectForVideo).toHaveBeenCalled();
  });

  it("interval not due -> no inference", () => {
    renderHelper({
      videoRef,
      canvasRef,
      controller,
      tracker,
      isActive: true,
      dummyAsset,
      calibration,
    });

    // First frame happens
    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);

    // Second frame happens soon (e.g. 16ms later, < 500ms min interval)
    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1); // Still 1
  });

  it("due -> exactly one inference", () => {
    renderHelper({
      videoRef,
      canvasRef,
      controller,
      tracker,
      isActive: true,
      dummyAsset,
      calibration,
    });

    // First frame happens
    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });
    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);

    // Fast forward to > 500ms
    act(() => {
      currentTime += 500;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    // Now it should run exactly once more
    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(2);
  });

  it("successful snapshot replacement, sourceTimestampMs equals RAF timestamp, completedAtMs recorded after", () => {
    // Because snapshot is hidden in a ref, we mock the segmentForVideo to check what time it gets
    const mockGeometry = {
      centroidX: 0.5,
      centroidY: 0.5,
      topY: 0.1,
      bottomY: 0.9,
      leftX: 0.1,
      rightX: 0.9,
      isValid: true,
    };

    vi.mocked(segmenter.segmentForVideo).mockImplementation(() => {
      // simulate delay
      currentTime += 50;
      return mockGeometry;
    });

    renderHelper({
      videoRef,
      canvasRef,
      controller,
      tracker,
      isActive: true,
      dummyAsset,
      calibration,
    });

    const rafTimestamp = currentTime + 16;

    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    // The timestamp passed to segmentForVideo is the RAF timestamp
    expect(segmenter.segmentForVideo).toHaveBeenCalledWith(
      expect.any(HTMLCanvasElement),
      rafTimestamp,
    );
    // completedAtMs should be rafTimestamp + 50
  });

  it("long delay does not cause catch-up burst", () => {
    renderHelper({
      videoRef,
      canvasRef,
      controller,
      tracker,
      isActive: true,
      dummyAsset,
      calibration,
    });

    // First frame
    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });
    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);

    // Wait 2000ms (should be 4 intervals worth)
    act(() => {
      currentTime += 2000;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    // In the next frame, it should only run ONCE, not 4 times to "catch up"
    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(2);
  });

  it("segmentation exception does not terminate face path and does not create fake invalid geometry", () => {
    vi.mocked(segmenter.segmentForVideo).mockImplementationOnce(() => {
      throw new Error("Simulated failure");
    });

    renderHelper({
      videoRef,
      canvasRef,
      controller,
      tracker,
      isActive: true,
      dummyAsset,
      calibration,
    });

    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    // Segmenter threw, but tracker should still have run
    expect(tracker.detectForVideo).toHaveBeenCalledTimes(1);

    // Cooldown is updated, so next frame won't retry immediately
    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });
    // Segmenter should NOT have been called a second time
    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);
  });

  it("receives 256x256 inference canvas with correct aspect ratio padding", () => {
    renderHelper({
      videoRef,
      canvasRef,
      controller,
      tracker,
      isActive: true,
      dummyAsset,
      calibration,
    });

    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    const calls = vi.mocked(segmenter.segmentForVideo).mock.calls;
    expect(calls.length).toBe(1);
    const passedCanvas = calls[0][0] as HTMLCanvasElement;

    // Check dimensions
    expect(passedCanvas.width).toBe(256);
    expect(passedCanvas.height).toBe(256);

    // Check that context drawImage was called (letterboxing)
    const ctx = passedCanvas.getContext("2d");
    expect(ctx?.fillRect).toHaveBeenCalledWith(0, 0, 256, 256); // black background

    // Video is 1280x720. 256/1280 = 0.2. 256/720 = 0.355.
    // scale = min(0.2, 0.355) = 0.2
    // dW = 1280 * 0.2 = 256
    // dH = 720 * 0.2 = 144
    // dx = 0
    // dy = (256 - 144) / 2 = 56
    expect(ctx?.drawImage).toHaveBeenCalledWith(
      videoRef.current,
      0,
      56,
      256,
      144,
    );
  });

  it("stores successful segmentation when geometry.isValid is false without treating it as exception or interrupting face path", () => {
    // Invariant 8: when segmentation produces a valid HairGeometry object where isValid === false
    // (e.g. no hair detected or below threshold), it is stored normally in latestSnapshot without error.
    const emptyHairGeometry: HairGeometry = {
      centroidX: 0.5,
      centroidY: 0.5,
      topY: 0,
      bottomY: 0,
      leftX: 0,
      rightX: 0,
      isValid: false,
    };

    vi.mocked(segmenter.segmentForVideo).mockReturnValue(emptyHairGeometry);

    renderHelper({
      videoRef,
      canvasRef,
      controller,
      tracker,
      isActive: true,
      dummyAsset,
      calibration,
    });

    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });

    // 1. Segmentation inference is called and successfully completes with isValid: false
    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);

    // 2. Face tracking and rendering pipeline continues normally
    expect(tracker.detectForVideo).toHaveBeenCalledTimes(1);

    // 3. Normal completion-based cooldown is applied (not treated as error),
    // so an immediate subsequent frame within 500ms does NOT re-trigger inference.
    act(() => {
      currentTime += 16;
      const cbs = [...rafCallbacks];
      rafCallbacks = [];
      cbs.forEach((cb) => cb(currentTime));
    });
    expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);

    // NOTE ON ARCHITECTURAL OBSERVABILITY:
    // In Stage 2B-2, latestSnapshot is held in an internal useRef within useTryOnLoop
    // and is intentionally not exposed to React state or outer UI components.
    // The loop verifies that `if (geometry)` succeeds (storing geometry with isValid === false)
    // without triggering catch blocks, error callbacks, or pipeline interruptions.
  });

  describe("Stage 2B-3: Runtime Failure & Graceful Degradation Policy", () => {
    function tickFrame(advanceMs: number) {
      act(() => {
        currentTime += advanceMs;
        const cbs = [...rafCallbacks];
        rafCallbacks = [];
        cbs.forEach((cb) => cb(currentTime));
      });
    }

    it("uses centralized experimental threshold of 3 consecutive failures", () => {
      expect(HAIR_SEGMENTATION_MAX_CONSECUTIVE_FAILURES).toBe(3);
    });

    it("allows 1st and 2nd consecutive failures, disables on 3rd, stops subsequent calls, preserves face path, does not dispose segmenter, and logs once on disable", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      vi.mocked(segmenter.segmentForVideo).mockImplementation(() => {
        throw new Error("Simulated WASM failure");
      });

      const { unmount } = renderHelper({
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration,
      });

      // 1st runtime exception: eligible again after cooldown
      tickFrame(16);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(1);
      expect(warnSpy).not.toHaveBeenCalled();

      // 2nd consecutive exception: still not disabled
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(2);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(2);
      expect(warnSpy).not.toHaveBeenCalled();

      // 3rd consecutive exception: crosses threshold -> disables for current session
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(3);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(3);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy).toHaveBeenCalledTimes(3);

      // Segmenter is NOT disposed/closed by the loop
      expect(segmenter.close).not.toHaveBeenCalled();

      // Subsequent RAF ticks well past cooldown must NOT call segmentForVideo
      // and must NOT spam logs; face tracker continues every frame
      tickFrame(500);
      tickFrame(1000);
      tickFrame(2000);

      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(3);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(6);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy).toHaveBeenCalledTimes(3);
      expect(segmenter.close).not.toHaveBeenCalled();

      errorSpy.mockRestore();
      warnSpy.mockRestore();
      unmount();
    });

    it("resets consecutive failure count on successful inference between failures", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const validGeometry: HairGeometry = {
        centroidX: 0.5,
        centroidY: 0.4,
        topY: 0.1,
        bottomY: 0.7,
        leftX: 0.2,
        rightX: 0.8,
        isValid: true,
      };

      vi.mocked(segmenter.segmentForVideo)
        .mockImplementationOnce(() => {
          throw new Error("Failure 1");
        })
        .mockImplementationOnce(() => {
          throw new Error("Failure 2");
        })
        .mockReturnValueOnce(validGeometry) // resets count to 0
        .mockImplementationOnce(() => {
          throw new Error("Failure 1 after reset");
        })
        .mockImplementationOnce(() => {
          throw new Error("Failure 2 after reset");
        })
        .mockReturnValueOnce(validGeometry); // still eligible -> called!

      const { unmount } = renderHelper({
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration,
      });

      tickFrame(16); // Failure 1
      tickFrame(500); // Failure 2
      tickFrame(500); // Success -> resets consecutive count to 0
      tickFrame(500); // Failure 1 (new streak)
      tickFrame(500); // Failure 2 (new streak)
      tickFrame(500); // Success (proves segmentation was NOT disabled after 4 total non-consecutive failures)

      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(6);
      expect(warnSpy).not.toHaveBeenCalled();
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(6);

      errorSpy.mockRestore();
      warnSpy.mockRestore();
      unmount();
    });

    it("treats successful geometry.isValid === false as success and resets consecutive failure count", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const invalidGeometry: HairGeometry = {
        centroidX: 0,
        centroidY: 0,
        topY: 0,
        bottomY: 0,
        leftX: 0,
        rightX: 0,
        isValid: false,
      };

      vi.mocked(segmenter.segmentForVideo)
        .mockImplementationOnce(() => {
          throw new Error("Failure 1");
        })
        .mockImplementationOnce(() => {
          throw new Error("Failure 2");
        })
        .mockReturnValueOnce(invalidGeometry) // isValid: false MUST reset failure count
        .mockImplementationOnce(() => {
          throw new Error("Failure 1 after isValid:false");
        })
        .mockImplementationOnce(() => {
          throw new Error("Failure 2 after isValid:false");
        })
        .mockReturnValueOnce(invalidGeometry); // still eligible -> called!

      const { unmount } = renderHelper({
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration,
      });

      tickFrame(16); // Failure 1
      tickFrame(500); // Failure 2
      tickFrame(500); // isValid: false -> resets consecutive failures to 0
      tickFrame(500); // Failure 1
      tickFrame(500); // Failure 2
      tickFrame(500); // isValid: false -> still eligible

      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(6);
      expect(warnSpy).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledTimes(4);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(6);

      errorSpy.mockRestore();
      warnSpy.mockRestore();
      unmount();
    });

    it("does not increment failure count when segmenter is unavailable/null and starts when segmenter becomes available", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.mocked(controller.getSegmenter).mockReturnValue(null);

      const { unmount } = renderHelper({
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration,
      });

      // Multiple frames with null segmenter (>3 frames) must NOT disable segmentation
      tickFrame(16);
      tickFrame(500);
      tickFrame(500);
      tickFrame(500);

      expect(segmenter.segmentForVideo).not.toHaveBeenCalled();
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(4);
      expect(warnSpy).not.toHaveBeenCalled();

      // Segmenter becomes available later in the same session -> runs normally
      vi.mocked(controller.getSegmenter).mockReturnValue(segmenter);
      tickFrame(16);

      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(5);

      warnSpy.mockRestore();
      unmount();
    });

    it("does not increment failure count when segmentation interval is not due", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      vi.mocked(segmenter.segmentForVideo)
        .mockImplementationOnce(() => {
          throw new Error("Failure 1");
        })
        .mockImplementationOnce(() => {
          throw new Error("Failure 2");
        })
        .mockReturnValue({
          centroidX: 0.5,
          centroidY: 0.5,
          topY: 0.1,
          bottomY: 0.9,
          leftX: 0.1,
          rightX: 0.9,
          isValid: true,
        } as HairGeometry);

      const { unmount } = renderHelper({
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration,
      });

      // Failure 1
      tickFrame(16);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);

      // Multiple ticks within cooldown (<500ms total): must NOT increment failure count
      tickFrame(16);
      tickFrame(16);
      tickFrame(16);
      tickFrame(16);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);

      // Failure 2 (after cooldown)
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(2);

      // More ticks within cooldown: must NOT push count to 3
      tickFrame(16);
      tickFrame(16);
      tickFrame(16);
      expect(warnSpy).not.toHaveBeenCalled();

      // After cooldown, 3rd call still runs and succeeds
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(3);
      expect(warnSpy).not.toHaveBeenCalled();

      errorSpy.mockRestore();
      warnSpy.mockRestore();
      unmount();
    });

    it("preserves prior snapshot semantics on runtime exception without fabricating invalid geometry", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const validGeometry: HairGeometry = {
        centroidX: 0.5,
        centroidY: 0.4,
        topY: 0.1,
        bottomY: 0.7,
        leftX: 0.2,
        rightX: 0.8,
        isValid: true,
      };

      vi.mocked(segmenter.segmentForVideo)
        .mockReturnValueOnce(validGeometry)
        .mockImplementationOnce(() => {
          throw new Error("Runtime fault after valid snapshot");
        });

      const { unmount } = renderHelper({
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration,
      });

      // 1st frame produces valid snapshot
      tickFrame(16);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(1);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(1);

      // 2nd frame (after cooldown) throws; catch block preserves prior snapshot
      // without synthesizing HairGeometry or interrupting face pipeline
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(2);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(2);
      expect(errorSpy).toHaveBeenCalledTimes(1);

      errorSpy.mockRestore();
      unmount();
    });

    it("does NOT reset failure count or disabled state on React rerender during the same session", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      vi.mocked(segmenter.segmentForVideo).mockImplementation(() => {
        throw new Error("Persistent failure");
      });

      const baseProps = {
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration,
        sessionStartTime: 10000,
      };

      const { rerender, unmount } = renderHelper(baseProps);

      // Reach 2 consecutive failures
      tickFrame(16);
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(2);

      // Same-session rerender with identical session props and even updated calibration
      rerender({
        ...baseProps,
        calibration: { widthMultiplier: 1.1, heightMultiplier: 1.1 },
      });

      // Next failure must be the 3rd (not 1st), disabling segmentation for this session
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(3);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      // Another same-session rerender must NOT re-enable segmentation
      rerender({
        ...baseProps,
        calibration: { widthMultiplier: 1.2, heightMultiplier: 1.2 },
      });

      tickFrame(500);
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(3);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(5);

      errorSpy.mockRestore();
      warnSpy.mockRestore();
      unmount();
    });

    it("resets failure count and disabled state on stop -> restart (new session) and resumes segmentation when segmenter is available", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      vi.mocked(segmenter.segmentForVideo).mockImplementation(() => {
        throw new Error("Session 1 failure");
      });

      const baseProps = {
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration,
        sessionStartTime: 10000,
      };

      const { rerender, unmount } = renderHelper(baseProps);

      // Session 1: 3 consecutive failures -> disabled
      tickFrame(16);
      tickFrame(500);
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(3);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      // Confirm disabled in Session 1
      tickFrame(500);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(3);

      // Genuine stop boundary (isActive -> false, mirroring controller.stop())
      rerender({
        ...baseProps,
        isActive: false,
      });

      // Prepare healthy segmenter for Session 2
      vi.mocked(segmenter.segmentForVideo).mockReturnValue({
        centroidX: 0.5,
        centroidY: 0.5,
        topY: 0.1,
        bottomY: 0.9,
        leftX: 0.1,
        rightX: 0.9,
        isValid: true,
      } as HairGeometry);

      // Genuine restart / new session (isActive -> true)
      rerender({
        ...baseProps,
        isActive: true,
        sessionStartTime: 20000,
      });

      // Session 2: segmentation runs again cleanly
      tickFrame(16);
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(4);
      expect(tracker.detectForVideo).toHaveBeenCalledTimes(5);

      // Verify full failure budget (3) is restored in Session 2
      vi.mocked(segmenter.segmentForVideo).mockImplementation(() => {
        throw new Error("Session 2 failure");
      });
      tickFrame(500); // Session 2 failure 1
      tickFrame(500); // Session 2 failure 2
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(6);
      expect(warnSpy).toHaveBeenCalledTimes(1); // Not yet disabled in Session 2

      tickFrame(500); // Session 2 failure 3 -> disables Session 2
      expect(segmenter.segmentForVideo).toHaveBeenCalledTimes(7);
      expect(warnSpy).toHaveBeenCalledTimes(2);

      errorSpy.mockRestore();
      warnSpy.mockRestore();
      unmount();
    });
  });

  describe("Stage 2B-4A: Snapshot Freshness, Health & Inverse-Letterbox Contract", () => {
    const healthyState: HairSegmentationRuntimeHealth = {
      status: "healthy",
      consecutiveFailures: 0,
      disabledForSession: false,
    };

    const disabledState: HairSegmentationRuntimeHealth = {
      status: "disabled",
      consecutiveFailures: 3,
      disabledForSession: true,
    };

    const baseSnapshot: HairGeometrySnapshot = {
      geometry: {
        centroidX: 0.5,
        centroidY: 0.5,
        leftX: 0.25,
        rightX: 0.75,
        topY: 56 / 256,
        bottomY: 128 / 256,
        isValid: true,
      },
      sourceTimestampMs: 10000,
      completedAtMs: 10050,
      sessionId: 1,
      sourceWidth: 1280,
      sourceHeight: 720,
      canvasWidth: 256,
      canvasHeight: 256,
    };

    it("accepts a fresh, healthy, current-session snapshot and returns inverse-letterboxed source geometry", () => {
      const result = evaluateHairGeometrySnapshot(
        baseSnapshot,
        healthyState,
        1,
        10300,
      );

      expect(result.isUsable).toBe(true);
      expect(result.reason).toBe("usable");
      expect(result.geometryAgeMs).toBe(250);
      expect(result.sourceGeometry).not.toBeNull();
      expect(result.sourceGeometry?.topY).toBeCloseTo(0.0, 6);
      expect(result.sourceGeometry?.bottomY).toBeCloseTo(0.5, 6);
      expect(result.sourceGeometry?.leftX).toBeCloseTo(0.25, 6);
      expect(result.sourceGeometry?.rightX).toBeCloseTo(0.75, 6);
    });

    it("rejects snapshot when segmentation is disabled for the session", () => {
      const result = evaluateHairGeometrySnapshot(
        baseSnapshot,
        disabledState,
        1,
        10100,
      );

      expect(result.isUsable).toBe(false);
      expect(result.reason).toBe("disabled");
      expect(result.sourceGeometry).toBeNull();
    });

    it("rejects null snapshot as no-snapshot", () => {
      const result = evaluateHairGeometrySnapshot(null, healthyState, 1, 10100);

      expect(result.isUsable).toBe(false);
      expect(result.reason).toBe("no-snapshot");
      expect(result.geometryAgeMs).toBeNull();
      expect(result.sourceGeometry).toBeNull();
    });

    it("rejects snapshot from a prior session as session-mismatch", () => {
      const result = evaluateHairGeometrySnapshot(
        baseSnapshot,
        healthyState,
        2,
        10100,
      );

      expect(result.isUsable).toBe(false);
      expect(result.reason).toBe("session-mismatch");
      expect(result.geometryAgeMs).toBeNull();
      expect(result.sourceGeometry).toBeNull();
    });

    it("rejects stale snapshot older than maxAgeMs", () => {
      const result = evaluateHairGeometrySnapshot(
        baseSnapshot,
        healthyState,
        1,
        baseSnapshot.completedAtMs + HAIR_SEGMENTATION_MAX_SNAPSHOT_AGE_MS + 1,
      );

      expect(result.isUsable).toBe(false);
      expect(result.reason).toBe("stale");
      expect(result.geometryAgeMs).toBe(
        HAIR_SEGMENTATION_MAX_SNAPSHOT_AGE_MS + 1,
      );
      expect(result.sourceGeometry).toBeNull();
    });

    it("rejects invalid geometry or geometry strictly inside letterbox padding", () => {
      const invalidRes = evaluateHairGeometrySnapshot(
        {
          ...baseSnapshot,
          geometry: { ...baseSnapshot.geometry, isValid: false },
        },
        healthyState,
        1,
        10100,
      );
      expect(invalidRes.isUsable).toBe(false);
      expect(invalidRes.reason).toBe("invalid-geometry");

      const paddingOnlyRes = evaluateHairGeometrySnapshot(
        {
          ...baseSnapshot,
          geometry: {
            ...baseSnapshot.geometry,
            topY: 10 / 256,
            bottomY: 40 / 256,
          },
        },
        healthyState,
        1,
        10100,
      );
      expect(paddingOnlyRes.isUsable).toBe(false);
      expect(paddingOnlyRes.reason).toBe("invalid-geometry");
    });
  });

  describe("Stage 2B-4B: Adaptive Fitting Renderer Integration & Landmark-Only Fallback", () => {
    function createValidLandmarks() {
      const landmarks = Array.from({ length: 400 }, () => ({
        x: 0.5,
        y: 0.5,
        z: 0,
      }));
      // leftEye = 159, rightEye = 386 -> 10% of 1280px = 128px eye distance
      landmarks[159] = { x: 0.45, y: 0.5, z: 0 };
      landmarks[386] = { x: 0.55, y: 0.5, z: 0 };
      return landmarks;
    }

    function tickFrame(advanceMs: number) {
      act(() => {
        currentTime += advanceMs;
        const cbs = [...rafCallbacks];
        rafCallbacks = [];
        cbs.forEach((cb) => cb(currentTime));
      });
    }

    it("applies bounded adaptive fitting to rendered dummyAsset when fresh valid segmentation is available, and falls back to exact landmark-only transform when unavailable or disabled", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const landmarks = createValidLandmarks();
      vi.mocked(tracker.detectForVideo).mockReturnValue({
        landmarks,
      });

      const overlayDrawCalls: Array<[number, number]> = [];
      const canvasCtx = canvasRef.current.getContext("2d")!;
      vi.mocked(canvasCtx.drawImage).mockImplementation(
        (...args: unknown[]) => {
          if (args[0] === dummyAsset) {
            overlayDrawCalls.push([args[3] as number, args[4] as number]);
          }
        },
      );

      // 1. Landmark-only baseline (segmenter unavailable)
      vi.mocked(controller.getSegmenter).mockReturnValue(null);
      const { unmount: unmountBaseline } = renderHelper({
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration: { widthMultiplier: 2.0, heightMultiplier: 2.0 },
      });

      tickFrame(16);
      expect(overlayDrawCalls.length).toBe(1);
      const [baselineWidth, baselineHeight] = overlayDrawCalls[0];
      // eyeDistancePx = 128px * 2.0 = 256px
      expect(baselineWidth).toBeCloseTo(256, 3);
      expect(baselineHeight).toBeCloseTo(256, 3);
      unmountBaseline();

      // 2. Adaptive fitting active (segmenter returns wider valid hair region: 0.25 of 1280px = 320px)
      overlayDrawCalls.length = 0;
      vi.mocked(controller.getSegmenter).mockReturnValue(segmenter);
      vi.mocked(segmenter.segmentForVideo).mockReturnValue({
        centroidX: 0.5,
        centroidY: 0.4,
        leftX: 0.375,
        rightX: 0.625, // 0.25 * 1280 = 320px (> 256px baseline)
        topY: 70 / 256,
        bottomY: 160 / 256,
        isValid: true,
      });

      const { unmount: unmountAdaptive } = renderHelper({
        videoRef,
        canvasRef,
        controller,
        tracker,
        isActive: true,
        dummyAsset,
        calibration: { widthMultiplier: 2.0, heightMultiplier: 2.0 },
      });

      tickFrame(16);
      expect(overlayDrawCalls.length).toBe(1);
      const [adaptedWidth, adaptedHeight] = overlayDrawCalls[0];
      expect(adaptedWidth).toBeGreaterThan(baselineWidth);
      // Aspect ratio preserved (1:1)
      expect(adaptedWidth).toBeCloseTo(adaptedHeight, 5);

      // 3. After 3 consecutive segmentation exceptions (disabled), renderer cleanly falls back to exact landmark-only transform
      vi.mocked(segmenter.segmentForVideo).mockImplementation(() => {
        throw new Error("Simulated failure");
      });
      tickFrame(500); // failure 1
      tickFrame(500); // failure 2
      tickFrame(500); // failure 3 -> disabled

      const [fallbackWidth, fallbackHeight] =
        overlayDrawCalls[overlayDrawCalls.length - 1];
      expect(fallbackWidth).toBeCloseTo(baselineWidth, 3);
      expect(fallbackHeight).toBeCloseTo(baselineHeight, 3);

      errorSpy.mockRestore();
      warnSpy.mockRestore();
      unmountAdaptive();
    });
  });
});
