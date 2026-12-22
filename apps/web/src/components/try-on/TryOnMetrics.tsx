import React from "react";
import { TryOnMetrics as TryOnMetricsType } from "../../lib/cv/performance-collector";

interface ExtendedMediaTrackCapabilities extends MediaTrackCapabilities {
  resizeMode?: string[];
  zoom?: { min?: number; max?: number; step?: number };
}

interface LayoutSnapshot {
  vidW: number;
  vidH: number;
  cIntW: number;
  cIntH: number;
  cRenderW: number;
  cRenderH: number;
  contRenderW: number;
  contRenderH: number;
  objectFit: string;
}

const INITIAL_LAYOUT: LayoutSnapshot = {
  vidW: 0,
  vidH: 0,
  cIntW: 0,
  cIntH: 0,
  cRenderW: 0,
  cRenderH: 0,
  contRenderW: 0,
  contRenderH: 0,
  objectFit: "unknown",
};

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
  const [layout, setLayout] = React.useState<LayoutSnapshot>(INITIAL_LAYOUT);

  React.useEffect(() => {
    if (isCollapsed) {
      return;
    }

    let rafId: number | null = null;

    const measure = () => {
      rafId = null;
      const video = videoRef?.current;
      const canvas = canvasRef?.current;
      const container = containerRef?.current;

      const canvasRect = canvas?.getBoundingClientRect();
      const containerRect = container?.getBoundingClientRect();

      let objectFit = "unknown";
      if (canvas && typeof window !== "undefined") {
        objectFit = window.getComputedStyle(canvas).objectFit;
      }

      const next: LayoutSnapshot = {
        vidW: video?.videoWidth ?? 0,
        vidH: video?.videoHeight ?? 0,
        cIntW: canvas?.width ?? 0,
        cIntH: canvas?.height ?? 0,
        cRenderW: canvasRect ? Math.round(canvasRect.width * 10) / 10 : 0,
        cRenderH: canvasRect ? Math.round(canvasRect.height * 10) / 10 : 0,
        contRenderW: containerRect
          ? Math.round(containerRect.width * 10) / 10
          : 0,
        contRenderH: containerRect
          ? Math.round(containerRect.height * 10) / 10
          : 0,
        objectFit,
      };

      setLayout((prev) =>
        prev.vidW === next.vidW &&
        prev.vidH === next.vidH &&
        prev.cIntW === next.cIntW &&
        prev.cIntH === next.cIntH &&
        prev.cRenderW === next.cRenderW &&
        prev.cRenderH === next.cRenderH &&
        prev.contRenderW === next.contRenderW &&
        prev.contRenderH === next.contRenderH &&
        prev.objectFit === next.objectFit
          ? prev
          : next,
      );
    };

    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(measure);
    };

    scheduleMeasure();

    const video = videoRef?.current;
    const canvas = canvasRef?.current;
    const container = containerRef?.current;

    if (video) {
      video.addEventListener("loadedmetadata", scheduleMeasure);
      video.addEventListener("resize", scheduleMeasure);
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && (canvas || container)) {
      resizeObserver = new ResizeObserver(scheduleMeasure);
      if (canvas) resizeObserver.observe(canvas);
      if (container) resizeObserver.observe(container);
    } else if (typeof window !== "undefined") {
      window.addEventListener("resize", scheduleMeasure);
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      if (video) {
        video.removeEventListener("loadedmetadata", scheduleMeasure);
        video.removeEventListener("resize", scheduleMeasure);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else if (typeof window !== "undefined") {
        window.removeEventListener("resize", scheduleMeasure);
      }
    };
  }, [isCollapsed, metrics, stream, videoRef, canvasRef, containerRef]);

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

  const caps =
    typeof track?.getCapabilities === "function"
      ? (track.getCapabilities() as ExtendedMediaTrackCapabilities)
      : undefined;
  const cons =
    typeof track?.getConstraints === "function"
      ? track.getConstraints()
      : undefined;

  const formatRange = (r?: { min?: number; max?: number }) =>
    r ? `[${r.min ?? "?"}-${r.max ?? "?"}]` : "unsupported";
  const formatArray = (a?: readonly string[]) =>
    Array.isArray(a) ? a.join(",") : "unsupported";

  const {
    vidW,
    vidH,
    cIntW,
    cIntH,
    cRenderW,
    cRenderH,
    contRenderW,
    contRenderH,
    objectFit,
  } = layout;

  const infW = p?.videoWidth ?? 0;
  const infH = p?.videoHeight ?? 0;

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
            <div>
              5. seg:{" "}
              {p.segmentationMs != null
                ? `${p.segmentationMs.toFixed(1)}ms`
                : "n/a"}
            </div>
            <div>
              6. geoAge:{" "}
              {p.geometryAgeMs != null
                ? `${Math.round(p.geometryAgeMs)}ms`
                : "n/a"}
            </div>
          </div>
          <div className="text-white/80">
            drawSum: {(p.videoDrawMs + p.overlayDrawMs).toFixed(1)}ms
          </div>
        </div>
      )}
    </div>
  );
}
