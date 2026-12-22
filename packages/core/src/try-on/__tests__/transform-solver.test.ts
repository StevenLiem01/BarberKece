import { describe, expect, it } from "vitest";
import {
  solveTransform,
  adaptTransformWithHairGeometry,
} from "../transform-solver.js";
import { AssetCalibration, HairGeometry, Pose } from "../types.js";

describe("TransformSolver", () => {
  const canvasWidth = 1000;
  const canvasHeight = 1000;

  it("calculates transform for a neutral pose and centered asset correctly", () => {
    const pose: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 100, // 10% of canvas width
      roll: 0,
    };

    const calibration: AssetCalibration = {
      widthMultiplier: 2.0, // asset should be 200px wide
      heightMultiplier: 2.0, // asset should be 200px high
    };

    const transform = solveTransform(
      pose,
      calibration,
      canvasWidth,
      canvasHeight,
    );

    // Anchor is at (500, 500)
    // Asset scaled size is 200x200
    // To center the asset on the anchor, top-left should be (400, 400)
    expect(transform).not.toBeNull();
    expect(transform?.translationX).toBe(400);
    expect(transform?.translationY).toBe(400);
    expect(transform?.width).toBe(200);
    expect(transform?.height).toBe(200);
    expect(transform?.rotation).toBe(0);
  });

  it("calculates transform for a scaled and rotated pose", () => {
    const pose: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 200, // 20% of canvas width
      roll: Math.PI / 4,
    };

    const calibration: AssetCalibration = {
      widthMultiplier: 1.0, // scaled asset width should be 200
      heightMultiplier: 1.5, // scaled asset height should be 300
    };

    const transform = solveTransform(
      pose,
      calibration,
      canvasWidth,
      canvasHeight,
    );

    // Scaled asset size is 200 x 300
    // Anchor is at (500, 500)
    // Top-left is (400, 350)
    expect(transform).not.toBeNull();
    expect(transform?.translationX).toBe(400);
    expect(transform?.translationY).toBe(350);
    expect(transform?.width).toBe(200);
    expect(transform?.height).toBe(300);
    expect(transform?.rotation).toBe(Math.PI / 4);
  });

  it("maintains equivalent relative size when resolution changes but physical proportion is constant", () => {
    // Face takes up 20% of the screen
    // Resolution 1: 1280x720. 20% of 1280 is 256 pixels.
    const pose1: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 256,
      roll: 0,
    };

    const calibration: AssetCalibration = {
      widthMultiplier: 2.0,
      heightMultiplier: 2.0,
    };

    const transform1 = solveTransform(pose1, calibration, 1280, 720);
    expect(transform1?.width).toBe(512); // Hairstyle is exactly 512px (which is 40% of 1280)

    // Resolution 2: 480x640. 20% of 480 is 96 pixels.
    const pose2: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 96,
      roll: 0,
    };

    const transform2 = solveTransform(pose2, calibration, 480, 640);
    expect(transform2?.width).toBe(192); // Hairstyle is exactly 192px (which is 40% of 480)

    // Invariant check: ratio of hairstyle width to canvas width must be identical (0.4)
    expect(transform1!.width / 1280).toBeCloseTo(0.4);
    expect(transform2!.width / 480).toBeCloseTo(0.4);
  });

  it("calculates transform with positive anchor offset", () => {
    const pose: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 100,
      roll: 0,
    };

    const calibration: AssetCalibration = {
      widthMultiplier: 2.0,
      heightMultiplier: 2.0,
      anchorOffsetX: 0.1, // shift left by 10% of width (20px)
      anchorOffsetY: 0.2, // shift up by 20% of height (40px)
    };

    const transform = solveTransform(
      pose,
      calibration,
      canvasWidth,
      canvasHeight,
    );

    // Default translation is (400, 400)
    // Offset translation is (400 - 20, 400 - 40) = (380, 360)
    expect(transform?.translationX).toBe(380);
    expect(transform?.translationY).toBe(360);
  });

  it("calculates transform with negative anchor offset", () => {
    const pose: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 100,
      roll: 0,
    };

    const calibration: AssetCalibration = {
      widthMultiplier: 2.0,
      heightMultiplier: 2.0,
      anchorOffsetX: -0.1, // shift right by 10% of width (20px)
      anchorOffsetY: -0.2, // shift down by 20% of height (40px)
    };

    const transform = solveTransform(
      pose,
      calibration,
      canvasWidth,
      canvasHeight,
    );

    // Default translation is (400, 400)
    // Offset translation is (400 - (-20), 400 - (-40)) = (420, 440)
    expect(transform?.translationX).toBe(420);
    expect(transform?.translationY).toBe(440);
  });

  it("returns null if canvas dimensions are invalid", () => {
    const pose: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 100,
      roll: 0,
    };
    const calibration: AssetCalibration = {
      widthMultiplier: 2.0,
      heightMultiplier: 2.0,
    };

    expect(solveTransform(pose, calibration, 0, 1000)).toBeNull();
    expect(solveTransform(pose, calibration, -500, 1000)).toBeNull();
    expect(solveTransform(pose, calibration, Number.NaN, 1000)).toBeNull();
    expect(solveTransform(pose, calibration, 1000, 0)).toBeNull();
    expect(solveTransform(pose, calibration, 1000, -100)).toBeNull();
    expect(
      solveTransform(pose, calibration, 1000, Number.POSITIVE_INFINITY),
    ).toBeNull();
  });

  describe("Validation against invalid inputs", () => {
    const validPose: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 100,
      roll: 0,
    };

    const validCalibration: AssetCalibration = {
      widthMultiplier: 2.0,
      heightMultiplier: 2.0,
    };

    it("returns null if pose is missing", () => {
      expect(
        solveTransform(null as unknown as Pose, validCalibration, 1000, 1000),
      ).toBeNull();
    });

    it("returns null if calibration is missing", () => {
      expect(
        solveTransform(
          validPose,
          null as unknown as AssetCalibration,
          1000,
          1000,
        ),
      ).toBeNull();
    });

    it("returns null if pose anchor is invalid", () => {
      expect(
        solveTransform(
          { ...validPose, anchor: { x: Number.NaN, y: 0.5 } },
          validCalibration,
          1000,
          1000,
        ),
      ).toBeNull();
      expect(
        solveTransform(
          { ...validPose, anchor: { x: 0.5, y: Number.POSITIVE_INFINITY } },
          validCalibration,
          1000,
          1000,
        ),
      ).toBeNull();
    });

    it("returns null if pose eyeDistancePx is invalid", () => {
      expect(
        solveTransform(
          { ...validPose, eyeDistancePx: 0 },
          validCalibration,
          1000,
          1000,
        ),
      ).toBeNull();
      expect(
        solveTransform(
          { ...validPose, eyeDistancePx: -100 },
          validCalibration,
          1000,
          1000,
        ),
      ).toBeNull();
      expect(
        solveTransform(
          { ...validPose, eyeDistancePx: Number.NaN },
          validCalibration,
          1000,
          1000,
        ),
      ).toBeNull();
    });

    it("returns null if pose roll is invalid", () => {
      expect(
        solveTransform(
          { ...validPose, roll: Number.NaN },
          validCalibration,
          1000,
          1000,
        ),
      ).toBeNull();
    });

    it("returns null if calibration widthMultiplier is invalid", () => {
      const invalidCals = [
        { widthMultiplier: 0, heightMultiplier: 2.0 },
        { widthMultiplier: -100, heightMultiplier: 2.0 },
        { widthMultiplier: Number.NaN, heightMultiplier: 2.0 },
      ];
      for (const cal of invalidCals) {
        expect(solveTransform(validPose, cal, 1000, 1000)).toBeNull();
      }
    });

    it("returns null if calibration heightMultiplier is invalid", () => {
      const invalidCals = [
        { widthMultiplier: 2.0, heightMultiplier: 0 },
        { widthMultiplier: 2.0, heightMultiplier: -100 },
        { widthMultiplier: 2.0, heightMultiplier: Number.NaN },
      ];
      for (const cal of invalidCals) {
        expect(solveTransform(validPose, cal, 1000, 1000)).toBeNull();
      }
    });

    it("returns null if anchor offsets are invalid", () => {
      expect(
        solveTransform(
          validPose,
          { ...validCalibration, anchorOffsetX: Number.NaN },
          1000,
          1000,
        ),
      ).toBeNull();
      expect(
        solveTransform(
          validPose,
          { ...validCalibration, anchorOffsetY: Number.POSITIVE_INFINITY },
          1000,
          1000,
        ),
      ).toBeNull();
    });
  });

  it("is mathematically repeatable for identical inputs", () => {
    const pose: Pose = {
      anchor: { x: 0.5, y: 0.5 },
      eyeDistancePx: 100,
      roll: 0.1,
    };
    const calibration: AssetCalibration = {
      widthMultiplier: 2.0,
      heightMultiplier: 2.0,
      anchorOffsetX: 0.05,
    };

    const transform1 = solveTransform(pose, calibration, 1000, 1000);
    const transform2 = solveTransform(pose, calibration, 1000, 1000);

    expect(transform1).toEqual(transform2);
  });
});

describe("adaptTransformWithHairGeometry", () => {
  const canvasWidth = 1000;
  const canvasHeight = 1000;
  const baseTransform = {
    translationX: 400,
    translationY: 300,
    width: 200,
    height: 300,
    rotation: 0.15,
  };

  it("returns baseTransform unchanged when hairGeometry is null, undefined, or invalid (landmark-only fallback)", () => {
    expect(
      adaptTransformWithHairGeometry(
        baseTransform,
        null,
        canvasWidth,
        canvasHeight,
      ),
    ).toBe(baseTransform);

    expect(
      adaptTransformWithHairGeometry(
        baseTransform,
        undefined,
        canvasWidth,
        canvasHeight,
      ),
    ).toBe(baseTransform);

    const invalidHair: HairGeometry = {
      centroidX: 0.5,
      centroidY: 0.3,
      leftX: 0.4,
      rightX: 0.6,
      topY: 0.2,
      bottomY: 0.4,
      isValid: false,
    };
    expect(
      adaptTransformWithHairGeometry(
        baseTransform,
        invalidHair,
        canvasWidth,
        canvasHeight,
      ),
    ).toBe(baseTransform);
  });

  it("refines width/height proportionally (preserving aspect ratio) and shifts gently toward valid hair geometry", () => {
    // Hair width = 240px (1.2x base width 200px), centroidX = 520px (+20px from center 500px), topY = 270px (-30px from baseTopY)
    const hair: HairGeometry = {
      centroidX: 0.52,
      centroidY: 0.35,
      leftX: 0.4,
      rightX: 0.64,
      topY: 0.27,
      bottomY: 0.45,
      isValid: true,
    };

    const adapted = adaptTransformWithHairGeometry(
      baseTransform,
      hair,
      canvasWidth,
      canvasHeight,
    );

    // 1.2x scale blended at 0.35 => 1 + (1.2 - 1) * 0.35 = 1.07
    expect(adapted.width).toBeCloseTo(214, 5);
    expect(adapted.height).toBeCloseTo(321, 5);
    // Aspect ratio preserved: 200/300 === adapted.width/adapted.height
    expect(adapted.width / adapted.height).toBeCloseTo(
      baseTransform.width / baseTransform.height,
      6,
    );
    // Rotation preserved from landmark pose
    expect(adapted.rotation).toBe(baseTransform.rotation);
    // Center shifted right toward 520px (positive shift)
    const adaptedCenterX = adapted.translationX + adapted.width / 2;
    expect(adaptedCenterX).toBeGreaterThan(500);
    expect(adaptedCenterX).toBeLessThan(520);
  });

  it("clamps extreme outlier hair masks to safe scale and translation bounds", () => {
    // Huge noisy mask spanning almost the entire frame (900px wide, far off center)
    const outlierHair: HairGeometry = {
      centroidX: 0.95,
      centroidY: 0.05,
      leftX: 0.05,
      rightX: 0.95,
      topY: 0.01,
      bottomY: 0.9,
      isValid: true,
    };

    const adapted = adaptTransformWithHairGeometry(
      baseTransform,
      outlierHair,
      canvasWidth,
      canvasHeight,
    );

    // Max scale = 1 + (1.25 - 1) * 0.35 = 1.0875 => max width = 217.5
    expect(adapted.width).toBeCloseTo(217.5, 5);
    // Max horizontal shift = 0.15 * 200 * 0.35 = 10.5px from base center 500px
    const adaptedCenterX = adapted.translationX + adapted.width / 2;
    expect(adaptedCenterX).toBeCloseTo(510.5, 5);
    // Max vertical shift = -0.15 * 300 * 0.35 = -15.75px from base center 450px
    const adaptedCenterY = adapted.translationY + adapted.height / 2;
    expect(adaptedCenterY).toBeCloseTo(434.25, 5);
  });

  it("is deterministic for identical inputs", () => {
    const hair: HairGeometry = {
      centroidX: 0.48,
      centroidY: 0.32,
      leftX: 0.38,
      rightX: 0.62,
      topY: 0.28,
      bottomY: 0.44,
      isValid: true,
    };

    const a = adaptTransformWithHairGeometry(
      baseTransform,
      hair,
      canvasWidth,
      canvasHeight,
    );
    const b = adaptTransformWithHairGeometry(
      baseTransform,
      hair,
      canvasWidth,
      canvasHeight,
    );
    expect(a).toEqual(b);
  });
});
