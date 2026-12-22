/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from "vitest";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { TryOnMetrics } from "../TryOnMetrics";
import { TryOnMetrics as TryOnMetricsType } from "../../../lib/cv/performance-collector";

// @ts-expect-error React act environment flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const dummyMetrics: TryOnMetricsType = {
  fps: 30,
  latencyMs: 33.3,
  timeToFirstFrameMs: 120,
  profile: {
    totalFrameMs: 25.0,
    inferenceMs: 12.0,
    poseMs: 3.0,
    videoDrawMs: 4.0,
    overlayDrawMs: 6.0,
    videoWidth: 480,
    videoHeight: 640,
  },
};

describe("TryOnMetrics - Collapsible Runtime Metrics Debug Panel", () => {
  it("renders in expanded state by default with full telemetry and '− Metrics' toggle button", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(<TryOnMetrics metrics={dummyMetrics} />);
    });

    expect(container.textContent).toContain("RUN-TIME METRICS");
    expect(container.textContent).toContain("FPS: 30");
    expect(container.textContent).toContain("Latency: 33ms");
    expect(container.textContent).toContain("TTFF: 120ms");
    expect(container.textContent).toContain("STAGE TIMINGS");
    expect(container.textContent).toContain("DIMENSIONS & LAYOUT");

    const collapseBtn = container.querySelector(
      'button[aria-label="Collapse Runtime Metrics"]',
    );
    expect(collapseBtn).not.toBeNull();
    expect(collapseBtn?.textContent?.trim()).toBe("− Metrics");

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("collapses when clicking '− Metrics', hiding detailed telemetry and showing '+ Metrics' button", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(<TryOnMetrics metrics={dummyMetrics} />);
    });

    const collapseBtn = container.querySelector(
      'button[aria-label="Collapse Runtime Metrics"]',
    ) as HTMLButtonElement;
    expect(collapseBtn).not.toBeNull();

    // Click collapse
    act(() => {
      collapseBtn.click();
    });

    // Verify collapsed view
    expect(container.textContent).not.toContain("STAGE TIMINGS");
    expect(container.textContent).not.toContain("DIMENSIONS & LAYOUT");
    expect(container.textContent).not.toContain("TRACK SETTINGS");

    const expandBtn = container.querySelector(
      'button[aria-label="Expand Runtime Metrics"]',
    ) as HTMLButtonElement;
    expect(expandBtn).not.toBeNull();
    expect(expandBtn?.textContent?.trim()).toBe("+ Metrics");

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("expands again when clicking '+ Metrics', restoring all telemetry", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <TryOnMetrics metrics={dummyMetrics} defaultCollapsed={true} />,
      );
    });

    // Initially collapsed
    expect(container.textContent).not.toContain("STAGE TIMINGS");
    const expandBtn = container.querySelector(
      'button[aria-label="Expand Runtime Metrics"]',
    ) as HTMLButtonElement;
    expect(expandBtn).not.toBeNull();
    expect(expandBtn?.textContent?.trim()).toBe("+ Metrics");

    // Click expand
    act(() => {
      expandBtn.click();
    });

    // Verify restored expanded view
    expect(container.textContent).toContain("RUN-TIME METRICS");
    expect(container.textContent).toContain("FPS: 30");
    expect(container.textContent).toContain("STAGE TIMINGS");
    expect(container.textContent).toContain("DIMENSIONS & LAYOUT");

    const collapseBtn = container.querySelector(
      'button[aria-label="Collapse Runtime Metrics"]',
    );
    expect(collapseBtn).not.toBeNull();
    expect(collapseBtn?.textContent?.trim()).toBe("− Metrics");

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
