import { useState, useCallback, useRef, useEffect } from "react";
import {
  TryOnController,
  TryOnPrimaryState,
  TryOnTrackingState,
  TryOnErrorType,
  TryOnStateError,
} from "../lib/cv/try-on-controller";
import { MediaPipeFaceTracker } from "../lib/cv/mediapipe-tracker";
import { FacingMode } from "../lib/cv/camera-controller";

export type {
  TryOnPrimaryState,
  TryOnTrackingState,
  TryOnErrorType,
  TryOnStateError,
};

export function useTryOnState(customController?: TryOnController) {
  const [primaryState, setPrimaryState] = useState<TryOnPrimaryState>("idle");
  const [trackingState, setTrackingState] =
    useState<TryOnTrackingState>("no-face");
  const [error, setError] = useState<TryOnStateError | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [tracker, setTracker] = useState<MediaPipeFaceTracker | null>(null);
  const [canFlip, setCanFlip] = useState(false);
  const [facingMode, setFacingMode] = useState<FacingMode>("user");

  const [ownedController, setOwnedController] =
    useState<TryOnController | null>(null);

  const controllerRef = useRef<TryOnController | null>(null);
  const isOwnedRef = useRef<boolean>(false);

  const getOrCreateController = useCallback(() => {
    if (customController) {
      isOwnedRef.current = false;
      controllerRef.current = customController;
      return customController;
    }

    if (!controllerRef.current) {
      isOwnedRef.current = true;
      const created = new TryOnController({
        onStateChange: (s) => setPrimaryState(s),
        onTrackingStateChange: (t) => setTrackingState(t),
        onErrorChange: (err) => setError(err),
        onStreamChange: (st) => setStream(st),
        onTrackerChange: (tr) => setTracker(tr),
        onCanFlipChange: (cf) => setCanFlip(cf),
        onFacingModeChange: (fm) => setFacingMode(fm),
      });
      controllerRef.current = created;
      setOwnedController(created);
    }
    return controllerRef.current;
  }, [customController]);

  const isRunning = primaryState === "running" && !!stream && !!tracker;

  const handleStart = useCallback(async () => {
    await getOrCreateController().start();
  }, [getOrCreateController]);

  const handleStop = useCallback(() => {
    (customController ?? controllerRef.current)?.stop();
  }, [customController]);

  const handleRetry = useCallback(async () => {
    await getOrCreateController().retry();
  }, [getOrCreateController]);

  const handleReset = useCallback(() => {
    (customController ?? controllerRef.current)?.reset();
  }, [customController]);

  const handleToggleFacingMode = useCallback(async (): Promise<
    MediaStream | null | undefined
  > => {
    return getOrCreateController().toggleFacingMode();
  }, [getOrCreateController]);

  const handleTrackingStatusChange = useCallback(
    (status: "detected" | "lost") => {
      (customController ?? controllerRef.current)?.onTrackingStatusChange(
        status,
      );
    },
    [customController],
  );

  useEffect(() => {
    return () => {
      if (isOwnedRef.current && controllerRef.current) {
        controllerRef.current.dispose();
        controllerRef.current = null;
        isOwnedRef.current = false;
      }
    };
  }, [customController]);

  return {
    controller: customController ?? ownedController,
    stream,
    tracker,
    primaryState,
    trackingState,
    error,
    isRunning,
    facingMode,
    canFlip,
    start: handleStart,
    stop: handleStop,
    retry: handleRetry,
    reset: handleReset,
    toggleFacingMode: handleToggleFacingMode,
    handleTrackingStatusChange,
  };
}
