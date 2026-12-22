import { FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision";
import { HairGeometry } from "@barberkece/core/try-on";
import { extractGeometryFromSegmenterResult } from "./hair-segmenter-adapter";

export class MediaPipeHairSegmenter {
  private segmenter: ImageSegmenter | null = null;

  async initialize(): Promise<void> {
    const vision = await FilesetResolver.forVisionTasks("/models/wasm");
    this.segmenter = await ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "/models/hair_segmenter.tflite",
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    });
  }

  segmentForVideo(
    video: HTMLVideoElement | HTMLCanvasElement,
    timestamp: number,
  ): HairGeometry | null {
    if (!this.segmenter) {
      return null;
    }

    if ("readyState" in video) {
      if (video.readyState < 2) {
        return null;
      }
    } else if (video.width === 0 || video.height === 0) {
      return null;
    }

    // segmentForVideo returns ImageSegmenterResult.
    // extractGeometryFromSegmenterResult extracts HairGeometry and guarantees MPMask cleanup.
    const result = this.segmenter.segmentForVideo(video, timestamp);
    return extractGeometryFromSegmenterResult(result);
  }

  close(): void {
    if (this.segmenter) {
      try {
        this.segmenter.close();
      } catch {
        // Safe discard
      }
      this.segmenter = null;
    }
  }
}
