"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTryOnState } from "../../hooks/use-try-on-state";
import { useTryOnLoop } from "../../hooks/use-try-on-loop";
import { AssetCalibration } from "@barberkece/core/try-on";
import { TryOnMetrics as TryOnMetricsType } from "../../lib/cv/performance-collector";

import { TryOnPrivacyScreen } from "./TryOnPrivacyScreen";
import { TryOnControls } from "./TryOnControls";
import { TryOnFeedbackOverlay } from "./TryOnFeedbackOverlay";
import { TryOnMetrics } from "./TryOnMetrics";

const DUMMY_CALIBRATION: AssetCalibration = {
  // Temporary dimensionless multipliers for physical tuning.
  // Represents hairstyle size relative to physical eye distance.
  widthMultiplier: 2.9,
  heightMultiplier: 4.0,
  // Align center of the asset to the anchor
  anchorOffsetX: 0,
  anchorOffsetY: 0.10,
};

export function VirtualTryOn() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [dummyAsset, setDummyAsset] = useState<HTMLImageElement | null>(null);
  const [metrics, setMetrics] = useState<TryOnMetricsType | null>(null);
  const [isDebugMode, setIsDebugMode] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);

  const {
    controller,
    stream,
    tracker,
    primaryState,
    trackingState,
    error,
    isRunning,
    start,
    stop,
    retry,
    reset,
    toggleFacingMode,
    canFlip,
    handleTrackingStatusChange,
  } = useTryOnState();

  // Check for debug flag on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDebugMode(window.location.search.includes("debug=true"));
    }
  }, []);

  // Load dummy asset
  useEffect(() => {
    const img = new Image();
    img.src = "/images/dummy-hairstyle.png";
    img.onload = () => setDummyAsset(img);
  }, []);

  // Sync stream to video element
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Handled or ignored
        });
      }
    }
  }, [stream]);

  // Teardown on unmount
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const handleStart = useCallback(() => {
    setSessionStartTime(performance.now());
    start();
  }, [start]);

  const handleRetry = useCallback(() => {
    setSessionStartTime(performance.now());
    retry();
  }, [retry]);

  useTryOnLoop({
    videoRef,
    canvasRef,
    controller,
    tracker,
    isActive: isRunning,
    dummyAsset,
    calibration: DUMMY_CALIBRATION,
    onTrackingStatusChange: handleTrackingStatusChange,
    onMetricsChange: isDebugMode ? setMetrics : undefined,
    sessionStartTime,
  });

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-[400px] aspect-[3/4] sm:aspect-[9/16] bg-bk-ink rounded-2xl overflow-hidden shadow-2xl mx-auto flex flex-col"
    >
      {/* 0. Debug Metrics */}
      {isDebugMode && metrics && (
        <div className="absolute top-2 left-2 right-2 z-50 pointer-events-none flex flex-col gap-2">
          <TryOnMetrics
            metrics={metrics}
            stream={stream}
            videoRef={videoRef}
            canvasRef={canvasRef}
            containerRef={containerRef}
          />
        </div>
      )}

      {/* 1. Privacy / Idle Screen */}
      {primaryState === "idle" && (
        <TryOnPrivacyScreen
          onAccept={handleStart}
          isInitializing={false}
        />
      )}

      {/* 2. Video / Canvas Container */}
      <video
        ref={videoRef}
        className="hidden"
        playsInline
        autoPlay
        muted
        aria-hidden="true"
      />
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-300 ${primaryState === "running" ? "opacity-100" : "opacity-0"
          }`}
        aria-hidden="true"
      />

      {/* 3. Feedback Overlay (Loading, Error, Looking for face) */}
      <TryOnFeedbackOverlay
        primaryState={primaryState}
        trackingState={trackingState}
        error={error}
        onRetry={handleRetry}
        onReset={reset}
      />

      {/* 4. Controls (only visible when running or initializing, unless error) */}
      {(primaryState === "running" || primaryState === "initializing") && (
        <TryOnControls
          onStop={stop}
          onFlip={toggleFacingMode}
          canFlip={canFlip}
          hairstyleName="Dummy Hairstyle"
        />
      )}
    </div>
  );
}
