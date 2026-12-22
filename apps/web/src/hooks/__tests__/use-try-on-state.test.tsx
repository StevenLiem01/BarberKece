/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { useTryOnState } from "../use-try-on-state";
import { TryOnController } from "../../lib/cv/try-on-controller";

// @ts-expect-error React act environment flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Mock dependencies that would require browser APIs
vi.mock("../../lib/cv/camera-controller", () => {
  return {
    CameraController: vi.fn().mockImplementation(function() {
      return {
        start: vi.fn().mockResolvedValue({}),
        stop: vi.fn(),
        dispose: vi.fn(),
      };
    }),
  };
});

vi.mock("../../lib/cv/mediapipe-tracker", () => {
  return {
    MediaPipeFaceTracker: vi.fn().mockImplementation(function() {
      return {
        initialize: vi.fn().mockResolvedValue(undefined),
        close: vi.fn(),
      };
    }),
  };
});

vi.mock("../../lib/cv/mediapipe-hair-segmenter", () => {
  return {
    MediaPipeHairSegmenter: vi.fn().mockImplementation(function() {
      return {
        initialize: vi.fn().mockResolvedValue(undefined),
        close: vi.fn(),
        segmentForVideo: vi.fn().mockReturnValue(null),
      };
    }),
  };
});

describe("useTryOnState - Lifecycle and Ownership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("recreates the internal controller if strict mode unmounts it", async () => {
    let hookResult: ReturnType<typeof useTryOnState>;

    function TestComponent() {
      hookResult = useTryOnState();
      return null;
    }

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    // 1. Mount (Setup 1)
    await act(async () => {
      root.render(<TestComponent />);
    });

    expect(hookResult!.primaryState).toBe("idle");

    // 2. Unmount (Cleanup 1 - simulates Strict Mode unmount)
    await act(async () => {
      root.unmount();
    });

    // 3. Remount (Setup 2 - simulates Strict Mode remount)
    const container2 = document.createElement("div");
    const root2 = createRoot(container2);
    await act(async () => {
      root2.render(<TestComponent />);
    });

    // 4. Act: simulate user clicking ENABLE CAMERA
    await act(async () => {
      await hookResult!.start();
    });

    // Assert: The start() call successfully bypassed isDisposed and transitioned state
    expect(hookResult!.primaryState).not.toBe("idle");
    expect(["initializing", "permission-pending", "running"]).toContain(
      hookResult!.primaryState,
    );
  });

  it("does not dispose an externally injected custom controller", async () => {
    const customController = new TryOnController();
    const disposeSpy = vi.spyOn(customController, "dispose");

    let hookResult: ReturnType<typeof useTryOnState> | undefined;

    function TestComponent() {
      hookResult = useTryOnState(customController);
      return null;
    }

    const container = document.createElement("div");
    const root = createRoot(container);

    // Mount
    await act(async () => {
      root.render(<TestComponent />);
    });

    expect(hookResult?.primaryState).toBe("idle");

    // Unmount
    await act(async () => {
      root.unmount();
    });

    // The hook should NOT have disposed the custom controller
    expect(disposeSpy).not.toHaveBeenCalled();

    // We can still use it
    const isDisposed = (
      customController as unknown as { isDisposed: boolean }
    ).isDisposed;
    expect(isDisposed).toBe(false);
  });
});
