"use client";

import React, { useEffect, useRef, useState } from "react";
import { CameraController } from "../../lib/cv/camera-controller";
import {
  FilesetResolver,
  ImageSegmenter,
  MPMask,
} from "@mediapipe/tasks-vision";

// Experimental starting points
const EXPERIMENTAL_RESOLUTIONS = [
  { width: 256, height: 256 },
  { width: 384, height: 384 },
  { width: 512, height: 512 },
];

export function SegmentationPOC() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inferenceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [segmenter, setSegmenter] = useState<ImageSegmenter | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolutionIndex, setResolutionIndex] = useState(0);

  const [metrics, setMetrics] = useState({
    modelLoadMs: 0,
    inferenceMs: 0,
    cadenceMs: 0,
    maskWidth: 0,
    maskHeight: 0,
    status: "idle",
  });

  const cameraControllerRef = useRef<CameraController | null>(null);
  const rafId = useRef<number | null>(null);
  const lastInferenceTime = useRef(0);

  // Clean up camera and RAF on unmount
  useEffect(() => {
    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
      }
      if (cameraControllerRef.current) {
        cameraControllerRef.current.stop();
        cameraControllerRef.current.dispose();
      }
    };
  }, []);

  // Clean up segmenter on change or unmount
  useEffect(() => {
    return () => {
      if (segmenter) {
        try {
          segmenter.close();
        } catch {}
      }
    };
  }, [segmenter]);

  // Sync stream
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream]);

  const startPOC = async () => {
    setIsInitializing(true);
    setError(null);
    setMetrics((m) => ({ ...m, status: "loading model..." }));

    try {
      const t0 = performance.now();
      const vision = await FilesetResolver.forVisionTasks("/models/wasm");
      const newSegmenter = await ImageSegmenter.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "/models/hair_segmenter.tflite",
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        outputCategoryMask: true,
        outputConfidenceMasks: false,
      });
      const t1 = performance.now();

      setSegmenter(newSegmenter);
      setMetrics((m) => ({ ...m, modelLoadMs: Math.round(t1 - t0) }));

      setMetrics((m) => ({ ...m, status: "requesting camera..." }));
      const controller = new CameraController({
        onStreamChange: setStream,
        onError: (err) =>
          setError(err ? `[Camera] ${err.name}: ${err.message}` : null),
      });
      cameraControllerRef.current = controller;

      const newStream = await controller.start("user");
      if (!newStream) {
        throw new Error("Failed to acquire stream from CameraController");
      }
      setMetrics((m) => ({ ...m, status: "running" }));
    } catch (err) {
      const msg =
        err instanceof Error ? `${err.name}: ${err.message}` : String(err);
      setError(`[Init Failure] ${msg}`);
      setMetrics((m) => ({ ...m, status: "error" }));
    } finally {
      setIsInitializing(false);
    }
  };

  const stopPOC = () => {
    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }
    if (cameraControllerRef.current) {
      cameraControllerRef.current.stop();
    }
    setStream(null);
    setMetrics((m) => ({ ...m, status: "stopped" }));
  };

  useEffect(() => {
    if (!stream || !segmenter || !videoRef.current || !canvasRef.current)
      return;

    if (!inferenceCanvasRef.current) {
      inferenceCanvasRef.current = document.createElement("canvas");
    }
    const infCanvas = inferenceCanvasRef.current;
    const infCtx = infCanvas.getContext("2d", { willReadFrequently: true });

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (!infCtx || !ctx) return;

    let isActive = true;

    const processFrame = () => {
      if (!isActive) return;
      rafId.current = requestAnimationFrame(processFrame);

      if (video.readyState < 2 || video.videoWidth === 0) return;

      const targetRes = EXPERIMENTAL_RESOLUTIONS[resolutionIndex];
      if (infCanvas.width !== targetRes.width)
        infCanvas.width = targetRes.width;
      if (infCanvas.height !== targetRes.height)
        infCanvas.height = targetRes.height;

      if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
      if (canvas.height !== video.videoHeight)
        canvas.height = video.videoHeight;

      // 1. Draw mirrored video to visible canvas
      ctx.save();
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.restore();

      // 2. Draw unmirrored video to inference canvas (model needs normal view)
      infCtx.drawImage(video, 0, 0, targetRes.width, targetRes.height);

      const t0 = performance.now();

      // Perform synchronous inference on the main thread
      let result;
      let maskData: Uint8Array | Float32Array | null = null;
      let width = 0;
      let height = 0;
      const masksToClose: MPMask[] = [];

      try {
        try {
          // Use performance.now() to ensure strictly monotonic timestamps
          // even if RAF timestamps have tiny rounding glitches across effect recreations
          const inferenceTimestamp = performance.now();
          result = segmenter.segmentForVideo(infCanvas, inferenceTimestamp);

          // Handle different API versions of ImageSegmenterResult
          if (result) {
            if ("categoryMask" in result && result.categoryMask) {
              masksToClose.push(result.categoryMask);
            }
            const legacyResult = result as typeof result & {
              categoryMasks?: MPMask[];
            };
            if (Array.isArray(legacyResult.categoryMasks)) {
              masksToClose.push(...legacyResult.categoryMasks);
            }
            if (
              "confidenceMasks" in result &&
              Array.isArray(result.confidenceMasks)
            ) {
              masksToClose.push(...result.confidenceMasks);
            }
          }

          const maskObj = masksToClose.length > 0 ? masksToClose[0] : null;

          if (maskObj) {
            if (typeof maskObj.getAsUint8Array === "function") {
              maskData = maskObj.getAsUint8Array();
            } else if (typeof maskObj.getAsFloat32Array === "function") {
              maskData = maskObj.getAsFloat32Array();
            }
            width = maskObj.width;
            height = maskObj.height;
          }
        } catch (err) {
          console.error("Segmentation error", err);
        }

        const t1 = performance.now();
        const inferenceMs = t1 - t0;
        const cadenceMs = lastInferenceTime.current
          ? t1 - lastInferenceTime.current
          : 0;
        lastInferenceTime.current = t1;

        // 3. Draw mask visualization if available
        if (maskData && width > 0 && height > 0) {
          const imgData = new ImageData(width, height);

          // Hair segmenter typically outputs Hair=1, Background=0. Or if confidence mask, > 0.5
          for (let i = 0; i < maskData.length; i++) {
            const val = maskData[i];
            const isHair =
              maskData instanceof Float32Array ? val > 0.5 : val > 0;

            if (isHair) {
              imgData.data[i * 4] = 0;
              imgData.data[i * 4 + 1] = 255;
              imgData.data[i * 4 + 2] = 0;
              imgData.data[i * 4 + 3] = 128; // semi-transparent green
            }
          }

          const tempCanvas = document.createElement("canvas");
          tempCanvas.width = width;
          tempCanvas.height = height;
          tempCanvas.getContext("2d")?.putImageData(imgData, 0, 0);

          ctx.save();
          // Mirror the mask so it aligns with the mirrored video
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(tempCanvas, 0, 0, canvas.width, canvas.height);
          ctx.restore();

          setMetrics((m) => ({
            ...m,
            inferenceMs: Math.round(inferenceMs),
            cadenceMs: Math.round(cadenceMs),
            maskWidth: width,
            maskHeight: height,
          }));
        }
      } finally {
        for (const mask of masksToClose) {
          if (mask && typeof mask.close === "function") {
            try {
              mask.close();
            } catch {}
          }
        }
      }
    };

    rafId.current = requestAnimationFrame(processFrame);

    return () => {
      isActive = false;
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
      }
    };
  }, [stream, segmenter, resolutionIndex]);

  return (
    <div className="flex flex-col items-center gap-4">
      {error && (
        <div className="text-red-500 font-bold bg-red-100 p-4 rounded-xl">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        {!stream ? (
          <button
            onClick={startPOC}
            disabled={isInitializing}
            className="px-6 py-2 bg-bk-lime text-bk-ink font-bold rounded-full hover:bg-bk-lime/90 disabled:opacity-50"
          >
            {isInitializing ? "Starting..." : "Start POC"}
          </button>
        ) : (
          <button
            onClick={stopPOC}
            className="px-6 py-2 bg-red-500 text-white font-bold rounded-full hover:bg-red-600"
          >
            Stop
          </button>
        )}
      </div>

      <div className="flex gap-2 items-center flex-wrap justify-center">
        <span className="font-bold text-sm text-bk-ink/70">
          Resolution (Experimental):
        </span>
        {EXPERIMENTAL_RESOLUTIONS.map((res, i) => (
          <button
            key={i}
            onClick={() => setResolutionIndex(i)}
            className={`px-3 py-1 text-sm rounded-full ${resolutionIndex === i ? "bg-bk-ink text-white" : "bg-gray-200 text-bk-ink"}`}
          >
            {res.width}x{res.height}
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="relative w-full max-w-[400px] aspect-[3/4] sm:aspect-[9/16] bg-bk-ink rounded-2xl overflow-hidden shadow-2xl"
      >
        <div className="absolute top-2 left-2 z-50 bg-black/70 text-white text-xs p-2 rounded flex flex-col gap-1 font-mono pointer-events-none">
          <div>Status: {metrics.status}</div>
          <div>Load: {metrics.modelLoadMs}ms</div>
          <div>
            Resolution: {EXPERIMENTAL_RESOLUTIONS[resolutionIndex].width}x
            {EXPERIMENTAL_RESOLUTIONS[resolutionIndex].height}
          </div>
          <div>Inference: {metrics.inferenceMs}ms</div>
          <div>
            Cadence: {metrics.cadenceMs}ms (~
            {metrics.cadenceMs > 0 ? Math.round(1000 / metrics.cadenceMs) : 0}
            fps)
          </div>
        </div>

        <video ref={videoRef} className="hidden" playsInline autoPlay muted />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-contain"
        />
      </div>

      <div className="max-w-md text-sm text-bk-ink/70">
        <h3 className="font-bold mb-1">Manual Testing Scenarios</h3>
        <ul className="list-disc pl-5 flex flex-col gap-1">
          <li>Check frontal alignment, then left/right rotation.</li>
          <li>Check reasonable pitch and normal head movement.</li>
          <li>Compare simple vs cluttered backgrounds.</li>
          <li>Check partial hair visibility.</li>
          <li>Observe inference ms (main-thread block).</li>
        </ul>
      </div>
    </div>
  );
}
