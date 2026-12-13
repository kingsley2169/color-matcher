import { describe, it, expect } from "vitest";
import { hexToRgb, rgbToLab, rgbToXyz, xyzToLab } from "../src/conversions.js";

describe("hexToRgb", () => {
  it("should convert basic hex colors to RGB", () => {
    expect(hexToRgb("#FFFFFF")).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexToRgb("#000000")).toEqual({ r: 0, g: 0, b: 0 });
    expect(hexToRgb("#FF0000")).toEqual({ r: 255, g: 0, b: 0 });
    expect(hexToRgb("#00FF00")).toEqual({ r: 0, g: 255, b: 0 });
    expect(hexToRgb("#0000FF")).toEqual({ r: 0, g: 0, b: 255 });
  });

  it("should handle different hex formats (via normalizeHex)", () => {
    // normalizeHex handles these cases, but we can confirm the flow
    expect(hexToRgb("ffc0cb")).toEqual({ r: 255, g: 192, b: 203 }); // Pink, no #, lowercase
    expect(hexToRgb("#ffc0cb")).toEqual({ r: 255, g: 192, b: 203 }); // Pink, with #, lowercase
  });

  it("should throw an error for invalid hex codes", () => {
    // This behavior comes from normalizeHex
    expect(() => hexToRgb("#12345")).toThrow();
    expect(() => hexToRgb("invalid")).toThrow();
    expect(() => hexToRgb("#GGGGGG")).toThrow();
  });
});

describe("rgbToXyz", () => {
  it("should convert white RGB to XYZ reference values", () => {
    const [x, y, z] = rgbToXyz({ r: 255, g: 255, b: 255 });
    expect(x).toBeCloseTo(0.95047);
    expect(y).toBeCloseTo(1.0);
    expect(z).toBeCloseTo(1.08883);
  });

  it("should convert black RGB to XYZ zero values", () => {
    const [x, y, z] = rgbToXyz({ r: 0, g: 0, b: 0 });
    expect(x).toBe(0);
    expect(y).toBe(0);
    expect(z).toBe(0);
  });

  it("should convert red RGB to XYZ", () => {
    const [x, y, z] = rgbToXyz({ r: 255, g: 0, b: 0 });
    expect(x).toBeCloseTo(0.4124, 3);
    expect(y).toBeCloseTo(0.2126, 3);
    expect(z).toBeCloseTo(0.0193, 3);
  });
});

describe("xyzToLab", () => {
  it("should convert reference white XYZ to Lab", () => {
    const lab = xyzToLab([0.95047, 1.0, 1.08883]); // D65 illuminant
    expect(lab.l).toBeCloseTo(100);
    expect(lab.a).toBeCloseTo(0);
    expect(lab.b).toBeCloseTo(0);
  });

  it("should convert black XYZ to Lab", () => {
    const lab = xyzToLab([0, 0, 0]);
    expect(lab.l).toBeCloseTo(0);
    expect(lab.a).toBeCloseTo(0);
    expect(lab.b).toBeCloseTo(0);
  });
});

describe("rgbToLab", () => {
  it("should convert primary colors to Lab correctly", () => {
    // Red
    const redLab = rgbToLab({ r: 255, g: 0, b: 0 });
    expect(redLab.l).toBeCloseTo(53.24, 1);
    expect(redLab.a).toBeCloseTo(80.09, 1);
    expect(redLab.b).toBeCloseTo(67.20, 1);

    // Green
    const greenLab = rgbToLab({ r: 0, g: 255, b: 0 });
    expect(greenLab.l).toBeCloseTo(87.73, 1);
    expect(greenLab.a).toBeCloseTo(-86.18, 1);
    expect(greenLab.b).toBeCloseTo(83.18, 1);

    // Blue
    const blueLab = rgbToLab({ r: 0, g: 0, b: 255 });
    expect(blueLab.l).toBeCloseTo(32.30, 1);
    expect(blueLab.a).toBeCloseTo(79.19, 1);
    expect(blueLab.b).toBeCloseTo(-107.86, 1);
  });

  it("should convert a gray color to Lab correctly", () => {
    const grayLab = rgbToLab({ r: 128, g: 128, b: 128 });
    expect(grayLab.l).toBeCloseTo(53.59, 1);
    expect(grayLab.a).toBeCloseTo(0, 1);
    expect(grayLab.b).toBeCloseTo(0, 1);
  });
});
