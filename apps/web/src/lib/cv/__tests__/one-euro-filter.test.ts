import { describe, it, expect, beforeEach } from "vitest";
import { OneEuroFilter } from "../one-euro-filter";

describe("OneEuroFilter", () => {
  let filter: OneEuroFilter;

  beforeEach(() => {
    // Defaults: freq=30, minCutoff=1.0, beta=0.0 (high smoothing, no adapt), dCutoff=1.0
    filter = new OneEuroFilter(30, 1.0, 0.0, 1.0);
  });

  it("should return the exact input on the first call (no history)", () => {
    const val = filter.filter(10, 1000);
    expect(val).toBe(10);
  });

  it("should smooth a step change", () => {
    filter.filter(10, 1000);
    const val = filter.filter(20, 1033); // ~30ms later
    expect(val).toBeGreaterThan(10);
    expect(val).toBeLessThan(20);
  });

  it("should pass a constant signal without jitter", () => {
    filter.filter(10, 1000);
    const val1 = filter.filter(10, 1033);
    const val2 = filter.filter(10, 1066);
    expect(val1).toBeCloseTo(10, 5);
    expect(val2).toBeCloseTo(10, 5);
  });

  it("should clear history on reset", () => {
    filter.filter(10, 1000);
    filter.filter(20, 1033);
    filter.reset();
    const val = filter.filter(20, 1066);
    expect(val).toBe(20); // Treated as first call
  });
});
