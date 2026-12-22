import React from "react";
import { TryOnMetrics as TryOnMetricsType } from "../../lib/cv/performance-collector";

interface TryOnMetricsProps {
  metrics: TryOnMetricsType;
  stream?: MediaStream | null;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  defaultCollapsed?: boolean;
}

export function TryOnMetrics({
  metrics,
  stream,
  videoRef,
  canvasRef,
  containerRef,
  defaultCollapsed = false,
}: TryOnMetricsProps) {
  const [isCollapsed, setIsCollapsed] = React.useState(defaultCollapsed);

  if (isCollapsed) {
    return (
      <div className="self-start pointer-events-auto">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="bg-black/90 hover:bg-black text-lime-400 font-mono text-[10px] sm:text-xs px-2.5 py-1 rounded-md shadow-xl border border-lime-500/40 active:scale-95 transition-transform flex items-center gap-1.5 touch-manipulation cursor-pointer select-none"
          aria-label="Expand Runtime Metrics"
        >
          <span className="font-bold text-white">+ Metrics</span>
        </button>
      </div>
    );
  }

  const p = metrics.profile;
  const track = stream?.getVideoTracks()[0];
  const settings = track?.getSettings() as
    (MediaTrackSettings & { resizeMode?: string; zoom?: number }) | undefined;

  const trackAny = track as any;
  const caps =
    typeof trackAny?.getCapabilities === "function"
      ? trackAny.getCapabilities()
      : undefined;
  const cons =
    typeof trackAny?.getConstraints === "function"
      ? trackAny.getConstraints()
      : undefined;

  const formatRange = (r: any) =>
    r ? `[${r.min ?? "?"}-${r.max ?? "?"}]` : "unsupported";
  const formatArray = (a: any) =>
    Array.isArray(a) ? a.join(",") : "unsupported";
  const formatVal = (v: any) =>
    v !== undefined ? JSON.stringify(v) : "unsupported";

  const video = videoRef?.current;
  const canvas = canvasRef?.current;
  const container = containerRef?.current;

  const vidW = video?.videoWidth ?? 0;
  const vidH = video?.videoHeight ?? 0;

  const infW = p?.videoWidth ?? 0;
  const infH = p?.videoHeight ?? 0;

  const cIntW = canvas?.width ?? 0;
  const cIntH = canvas?.height ?? 0;

  const canvasRect = canvas?.getBoundingClientRect();
  const containerRect = container?.getBoundingClientRect();
  const cRenderW = canvasRect ? Math.round(canvasRect.width * 10) / 10 : 0;
  const cRenderH = canvasRect ? Math.round(canvasRect.height * 10) / 10 : 0;
  const contRenderW = containerRect
    ? Math.round(containerRect.width * 10) / 10
    : 0;
  const contRenderH = containerRect
    ? Math.round(containerRect.height * 10) / 10
    : 0;

  let objectFit = "unknown";
  if (canvas && typeof window !== "undefined") {
    objectFit = window.getComputedStyle(canvas).objectFit;
  }

  const sourceType =
    infW > 0 && vidW > 0 && (infW !== vidW || infH !== vidH)
      ? "HTMLCanvasElement"
      : "HTMLVideoElement";

  return (
    <div className="bg-black/90 text-lime-400 font-mono text-[10px] sm:text-xs p-2 rounded-lg shadow-xl border border-lime-500/40 pointer-events-auto flex flex-col gap-1 max-h-[85vh] overflow-y-auto">
      {/* 1. Header & FPS / Latency */}
      <div className="flex items-center justify-between font-bold border-b border-lime-500/30 pb-0.5 text-white">
        <div className="flex items-center gap-2">
          <span>RUN-TIME METRICS</span>
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="bg-lime-500/20 hover:bg-lime-500/30 text-lime-300 text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded border border-lime-500/40 active:scale-95 transition-transform touch-manipulation cursor-pointer select-none"
            aria-label="Collapse Runtime Metrics"
          >
            − Metrics
          </button>
        </div>
        <span className="text-lime-300">FPS: {metrics.fps}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-2 text-[10px] sm:text-[11px]">
        <div>Latency: {Math.round(metrics.latencyMs)}ms</div>
        <div>
          TTFF:{" "}
          {metrics.timeToFirstFrameMs !== null
            ? `${Math.round(metrics.timeToFirstFrameMs)}ms`
            : "..."}
        </div>
      </div>

      {/* 2. Track Settings (Requirement A) */}
      <div className="border-t border-lime-500/20 pt-0.5 text-[9px] sm:text-[10px] flex flex-col gap-0.5">
        <div className="text-white/90 font-semibold flex items-center justify-between">
          <span>TRACK SETTINGS</span>
          <span className="text-lime-300 font-normal">
            {settings?.facingMode ?? "unknown"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-2 text-lime-300">
          <div>
            track: {settings?.width ?? "?"}x{settings?.height ?? "?"}
          </div>
          <div>
            ar:{" "}
            {settings?.aspectRatio
              ? settings.aspectRatio.toFixed(3)
              : settings?.width && settings?.height
                ? (settings.width / settings.height).toFixed(3)
                : "?"}
          </div>
          <div>
            fps: {settings?.frameRate ? Math.round(settings.frameRate) : "?"}
          </div>
          <div>resize: {settings?.resizeMode ?? "unsupported"}</div>
          <div>
            zoom:{" "}
            {settings?.zoom !== undefined
              ? settings.zoom.toFixed(2)
              : "unsupported"}
          </div>
        </div>
      </div>

      {/* 2b. CAPABILITIES & CONSTRAINTS */}
      <div className="border-t border-lime-500/20 pt-0.5 text-[9px] sm:text-[10px] flex flex-col gap-0.5">
        <div className="text-white/90 font-semibold flex items-center justify-between">
          <span>CAPS &amp; CONS</span>
        </div>
        <div className="grid grid-cols-2 gap-x-2 text-lime-300">
          <div>cw: {formatRange(caps?.width)}</div>
          <div>ch: {formatRange(caps?.height)}</div>
          <div>c-ar: {formatRange(caps?.aspectRatio)}</div>
          <div>c-fps: {formatRange(caps?.frameRate)}</div>
          <div>c-face: {formatArray(caps?.facingMode)}</div>
          <div>c-resz: {formatArray(caps?.resizeMode)}</div>
          <div>c-zoom: {formatRange(caps?.zoom)}</div>
        </div>
        <div className="text-lime-300 break-all leading-tight mt-0.5">
          cons: {cons ? JSON.stringify(cons) : "unsupported"}
        </div>
      </div>

      {/* 3. Dimensions & Layout (Requirement B) */}
      <div className="border-t border-lime-500/20 pt-0.5 text-[9px] sm:text-[10px] flex flex-col gap-0.5">
        <div className="text-white/90 font-semibold flex items-center justify-between">
          <span>DIMENSIONS &amp; LAYOUT</span>
          <span className="text-white font-normal">fit: {objectFit}</span>
        </div>
        <div className="grid grid-cols-2 gap-x-2 text-lime-300">
          <div>
            vid: {vidW}x{vidH}
          </div>
          <div>
            cvs-int: {cIntW}x{cIntH}
          </div>
          <div>
            cvs-box: {cRenderW}x{cRenderH}
          </div>
          <div>
            cnt-box: {contRenderW}x{contRenderH}
          </div>
        </div>
      </div>

      {/* 4. Inference Input (Requirement D) */}
      <div className="border-t border-lime-500/20 pt-0.5 text-[9px] sm:text-[10px] flex flex-col gap-0.5">
        <div className="text-white/90 font-semibold flex items-center justify-between">
          <span>INFERENCE INPUT</span>
          <span className="text-white">{sourceType}</span>
        </div>
        <div className="text-lime-300">
          effective input: {infW}x{infH}
        </div>
      </div>

      {/* 5. Performance Timing (Requirement C) */}
      {p && (
        <div className="border-t border-lime-500/20 pt-0.5 text-[9px] sm:text-[10px] flex flex-col gap-0.5">
          <div className="text-white/90 font-semibold flex items-center justify-between">
            <span>STAGE TIMINGS</span>
            <span className="text-lime-300 font-normal">
              total: {p.totalFrameMs.toFixed(1)}ms
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-2 text-lime-300">
            <div>1. infer: {p.inferenceMs.toFixed(1)}ms</div>
            <div>2. pose: {p.poseMs.toFixed(1)}ms</div>
            <div>3. vidDraw: {p.videoDrawMs.toFixed(1)}ms</div>
            <div>4. hairDraw: {p.overlayDrawMs.toFixed(1)}ms</div>
          </div>
          <div className="text-white/80">
            drawSum: {(p.videoDrawMs + p.overlayDrawMs).toFixed(1)}ms
          </div>
        </div>
      )}
    </div>
  );
}
