import { describe, it, expect } from "vitest";
import { findNearestColor, findAllClosestColors } from "../src/finder.js";
import { getColorListWithLab } from "../src/colorsList.js";
import type { ColorWithLab } from "../src/colorsList.js";
import { hexToRgb, rgbToLab } from "../src/conversions.js";
import type { Lab } from "../src/conversions.js";
import { deltaE76, deltaE94, deltaE2000 } from "../src/deltaE.js";

const sampleColors = [
  { hex: "#FFEBCD", name: "Blanched Almond" },
  { hex: "#FFDAB9", name: "Peach Puff" },
  { hex: "#CD853F", name: "Peru" },
  { hex: "#FFC0CB", name: "Pink" },
  { hex: "#DDA0DD", name: "Plum" },
  { hex: "#B0E0E6", name: "Powder Blue" },
  { hex: "#EAE0C8", name: "Zinc" },
];

describe("findNearestColor", () => {
  it("should return exact match with 0 distance for known colors", () => {
    for (const color of sampleColors) {
      const match = findNearestColor(color.hex);
      expect(match).toEqual({
        name: color.name,
        hex: color.hex,
        distance: 0,
      });
    }
  });

  it("should return the nearest color for close hex values", () => {
    const match = findNearestColor("#FFEBCC"); // slightly off Blanched Almond
    expect(match?.name).toBe("Blanched Almond");
    expect(match?.hex).toBe("#FFEBCD");
    expect(match?.distance).toBeGreaterThan(0);
    expect(match?.distance).toBeLessThan(2);
  });

  it("should return the nearest color using deltaE94", () => {
    const match = findNearestColor("#FFEBCC", { formula: "94" });
    expect(match?.name).toBe("Blanched Almond");
    expect(match?.distance).toBeGreaterThan(0);
  });

  it("should return the nearest color using deltaE2000", () => {
    const match = findNearestColor("#FFEBCC", { formula: "2000" });
    expect(match?.name).toBe("Blanched Almond");
    expect(match?.distance).toBeGreaterThan(0);
  });

  it("should throw an error for invalid hex", () => {
    expect(() => findNearestColor("#GGGGGG")).toThrow();
    expect(() => findNearestColor("12345")).toThrow();
    expect(() => findNearestColor('invalid-color')).toThrow('Invalid color format. Please provide a valid hex color.');
  });

  it("should use a custom color list when provided", () => {
    const customList: ColorWithLab[] = [
      { hex: "#FF0000", name: "My Red", lab: { l: 53.24, a: 80.09, b: 67.2 } },
      { hex: "#0000FF", name: "My Blue", lab: { l: 32.3, a: 79.19, b: -107.86 } },
    ];

    const match = findNearestColor("#EE0000", { colorList: customList });
    expect(match?.name).toBe("My Red");
  });

  it("should return null when an empty color list is provided", () => {
    const match = findNearestColor("#FF0000", { colorList: [] });
    expect(match).toBeNull();
  });
});

describe("findAllClosestColors", () => {
  // Not an exact entry in the built-in list, so every distance is computed.
  const input = "#FF1A00";
  const inputLab: Lab = rgbToLab(hexToRgb(input));

  const formulas = {
    "76": deltaE76,
    "94": deltaE94,
    "2000": deltaE2000,
  } as const;

  /** Every colour in the list with its distance from `input`, closest first. */
  const expectedRanking = (
    formula: keyof typeof formulas,
    list: readonly ColorWithLab[] = getColorListWithLab()
  ) =>
    list
      .map((c) => ({ name: c.name, hex: c.hex, distance: formulas[formula](inputLab, c.lab) }))
      .sort((a, b) => a.distance - b.distance);

  const withLab = (colors: { name: string; hex: string }[]): ColorWithLab[] =>
    colors.map((c) => ({ ...c, lab: rgbToLab(hexToRgb(c.hex)) }));

  const expectSortedByDistance = (matches: { distance: number }[]) => {
    for (let i = 1; i < matches.length; i++) {
      expect(matches[i]!.distance).toBeGreaterThanOrEqual(matches[i - 1]!.distance);
    }
  };

  describe("default options", () => {
    it("returns 5 matches by default", () => {
      expect(findAllClosestColors(input)).toHaveLength(5);
    });

    it("uses CIE76 by default", () => {
      expect(findAllClosestColors(input)).toEqual(findAllClosestColors(input, { formula: "76" }));
    });

    it("returns ColorMatch objects with name, hex and distance only", () => {
      for (const match of findAllClosestColors(input)) {
        expect(Object.keys(match).sort()).toEqual(["distance", "hex", "name"]);
        expect(match.name).toBeTypeOf("string");
        expect(match.hex).toMatch(/^#[0-9A-F]{6}$/);
        expect(match.distance).toBeTypeOf("number");
      }
    });

    it("accepts hex without '#', in lowercase and with an alpha channel", () => {
      const expected = findAllClosestColors(input);
      expect(findAllClosestColors("ff1a00")).toEqual(expected);
      expect(findAllClosestColors("#ff1a00")).toEqual(expected);
      expect(findAllClosestColors("#FF1A0080")).toEqual(expected);
    });
  });

  describe("formula", () => {
    for (const formula of ["76", "94", "2000"] as const) {
      describe(`CIE${formula === "2000" ? "DE2000" : formula}`, () => {
        it("computes each distance with the matching deltaE function", () => {
          const matches = findAllClosestColors(input, { formula, count: 10 });
          expect(matches).toHaveLength(10);
          const list = getColorListWithLab();
          for (const match of matches) {
            const color = list.find((c) => c.hex === match.hex)!;
            expect(match.distance).toBeCloseTo(formulas[formula](inputLab, color.lab), 10);
          }
        });

        it("returns the same ranking as computing every distance by hand", () => {
          const matches = findAllClosestColors(input, { formula, count: 10 });
          const expected = expectedRanking(formula).slice(0, 10);
          expect(matches.map((m) => m.name)).toEqual(expected.map((m) => m.name));
        });

        it("returns matches sorted by distance, closest first", () => {
          expectSortedByDistance(findAllClosestColors(input, { formula, count: 50 }));
        });

        it("agrees with findNearestColor on the closest match", () => {
          const [first] = findAllClosestColors(input, { formula });
          const nearest = findNearestColor(input, { formula });
          expect(first?.name).toBe(nearest?.name);
          expect(first?.distance).toBeCloseTo(nearest!.distance, 10);
        });
      });
    }

    it("gives different distances for different formulas", () => {
      const [d76, d94, d2000] = (["76", "94", "2000"] as const).map(
        (formula) => findAllClosestColors(input, { formula, count: 1 })[0]!.distance
      );
      expect(d76).not.toBeCloseTo(d94!, 5);
      expect(d76).not.toBeCloseTo(d2000!, 5);
    });
  });

  describe("count", () => {
    it("returns exactly `count` matches", () => {
      expect(findAllClosestColors(input, { count: 1 })).toHaveLength(1);
      expect(findAllClosestColors(input, { count: 3 })).toHaveLength(3);
      expect(findAllClosestColors(input, { count: 12 })).toHaveLength(12);
    });

    it("returns the closest `count` colours, in order", () => {
      const matches = findAllClosestColors(input, { count: 3, formula: "2000" });
      expect(matches).toEqual(expectedRanking("2000").slice(0, 3));
    });

    it("returns a prefix of a larger request", () => {
      const three = findAllClosestColors(input, { count: 3 });
      const eight = findAllClosestColors(input, { count: 8 });
      expect(eight.slice(0, 3)).toEqual(three);
    });

    it("returns an empty array when count is 0", () => {
      expect(findAllClosestColors(input, { count: 0 })).toEqual([]);
    });

    it("returns the whole list when count is larger than the list", () => {
      const listLength = getColorListWithLab().length;
      const matches = findAllClosestColors(input, { count: listLength + 100 });
      expect(matches).toHaveLength(listLength);
      expectSortedByDistance(matches);
    });
  });

  describe("threshold", () => {
    it("returns only matches within the threshold", () => {
      for (const formula of ["76", "94", "2000"] as const) {
        const matches = findAllClosestColors(input, { formula, threshold: 20 });
        expect(matches.length).toBeGreaterThan(0);
        for (const match of matches) {
          expect(match.distance).toBeLessThanOrEqual(20);
        }
      }
    });

    it("returns every colour within the threshold, sorted", () => {
      for (const formula of ["76", "94", "2000"] as const) {
        const matches = findAllClosestColors(input, { formula, threshold: 25 });
        const expected = expectedRanking(formula).filter((m) => m.distance <= 25);
        expect(matches).toEqual(expected);
      }
    });

    it("includes a colour whose distance equals the threshold exactly", () => {
      const [, second] = expectedRanking("76");
      const matches = findAllClosestColors(input, { threshold: second!.distance });
      expect(matches.map((m) => m.name)).toContain(second!.name);
      expect(matches).toHaveLength(2);
    });

    it("returns an exact match alone when threshold is 0", () => {
      const matches = findAllClosestColors("#FFEBCD", { threshold: 0 });
      expect(matches).toEqual([{ name: "Blanched Almond", hex: "#FFEBCD", distance: 0 }]);
    });

    it("returns an empty array when nothing is within the threshold", () => {
      expect(findAllClosestColors(input, { threshold: 0 })).toEqual([]);
    });

    it("can return more than the default count of 5", () => {
      expect(findAllClosestColors(input, { threshold: 40 }).length).toBeGreaterThan(5);
    });
  });

  describe("threshold takes priority over count", () => {
    it("ignores a small count when the threshold allows more matches", () => {
      const withThreshold = findAllClosestColors(input, { threshold: 40 });
      const both = findAllClosestColors(input, { threshold: 40, count: 1 });
      expect(withThreshold.length).toBeGreaterThan(1);
      expect(both).toEqual(withThreshold);
    });

    it("ignores a large count when the threshold allows fewer matches", () => {
      const both = findAllClosestColors(input, { threshold: 15, count: 50 });
      expect(both.length).toBeLessThan(50);
      expect(both).toEqual(findAllClosestColors(input, { threshold: 15 }));
    });

    it("ignores count even when count is 0", () => {
      const both = findAllClosestColors(input, { threshold: 40, count: 0 });
      expect(both.length).toBeGreaterThan(0);
    });

    it("applies with every formula", () => {
      for (const formula of ["76", "94", "2000"] as const) {
        const both = findAllClosestColors(input, { formula, threshold: 30, count: 1 });
        expect(both).toEqual(expectedRanking(formula).filter((m) => m.distance <= 30));
      }
    });
  });

  describe("custom colorList", () => {
    const palette = withLab([
      { name: "Brand Red", hex: "#D92027" },
      { name: "Brand Orange", hex: "#F57C00" },
      { name: "Brand Blue", hex: "#1B98E0" },
      { name: "Brand Green", hex: "#4CAF50" },
    ]);

    it("matches only against the custom list", () => {
      const matches = findAllClosestColors(input, { colorList: palette, count: 10 });
      const names = palette.map((c) => c.name);
      for (const match of matches) {
        expect(names).toContain(match.name);
      }
    });

    it("ranks the custom list correctly with every formula", () => {
      for (const formula of ["76", "94", "2000"] as const) {
        const matches = findAllClosestColors(input, { colorList: palette, formula });
        expect(matches).toEqual(expectedRanking(formula, palette));
        expect(matches[0]?.name).toBe("Brand Red");
      }
    });

    it("returns the whole custom list when count is larger than it", () => {
      expect(findAllClosestColors(input, { colorList: palette, count: 10 })).toHaveLength(palette.length);
    });

    it("applies count to the custom list", () => {
      const matches = findAllClosestColors(input, { colorList: palette, count: 2 });
      expect(matches).toEqual(expectedRanking("76", palette).slice(0, 2));
    });

    it("applies threshold to the custom list", () => {
      const matches = findAllClosestColors(input, { colorList: palette, threshold: 50, formula: "2000" });
      expect(matches).toEqual(expectedRanking("2000", palette).filter((m) => m.distance <= 50));
      expect(matches.length).toBeLessThan(palette.length);
    });

    it("returns an empty array for an empty list", () => {
      expect(findAllClosestColors(input, { colorList: [] })).toEqual([]);
      expect(findAllClosestColors(input, { colorList: [], threshold: 100 })).toEqual([]);
    });

    it("does not modify the custom list", () => {
      const copy = structuredClone(palette);
      findAllClosestColors(input, { colorList: palette, count: 10 });
      expect(palette).toEqual(copy);
    });
  });

  describe("invalid input", () => {
    const message = "Invalid color format. Please provide a valid hex color.";

    it.each([
      ["an empty string", ""],
      ["non-hex characters", "#GGGGGG"],
      ["too few digits", "12345"],
      ["3-digit shorthand", "#FFF"],
      ["7 digits", "#FFFFFFF"],
      ["a colour name", "red"],
      ["free text", "invalid-color"],
      ["an rgb() string", "rgb(255, 0, 0)"],
      ["surrounding whitespace", " #FF0000 "],
    ])("throws for %s", (_, value) => {
      expect(() => findAllClosestColors(value)).toThrow(message);
    });

    it("throws before applying any options", () => {
      expect(() => findAllClosestColors("#GGGGGG", { colorList: [] })).toThrow(message);
      expect(() => findAllClosestColors("#GGGGGG", { threshold: 10, formula: "2000" })).toThrow(message);
    });
  });
});


describe("option validation", () => {
  const input = "#FF1A00";
  const formulaMessage = /^Invalid formula: .*\. Expected "76", "94" or "2000"\.$/;

  // Plain-JavaScript callers can pass anything, so bypass the types here.
  const anyFormula = (value: unknown) => value as "76";

  describe("formula", () => {
    it.each([
      ["an unknown number string", "50"],
      ["a number instead of a string", 2000],
      ["a formula name", "CIEDE2000"],
      ["an empty string", ""],
      ["null", null],
      ["an inherited object key", "toString"],
      ["a prototype key", "__proto__"],
    ])("findAllClosestColors throws a RangeError for %s", (_, value) => {
      const call = () => findAllClosestColors(input, { formula: anyFormula(value) });
      expect(call).toThrow(RangeError);
      expect(call).toThrow(formulaMessage);
    });

    it.each([
      ["an unknown number string", "50"],
      ["a number instead of a string", 94],
      ["an inherited object key", "constructor"],
    ])("findNearestColor throws a RangeError for %s", (_, value) => {
      const call = () => findNearestColor(input, { formula: anyFormula(value) });
      expect(call).toThrow(RangeError);
      expect(call).toThrow(formulaMessage);
    });

    it("names the invalid value in the message", () => {
      expect(() => findAllClosestColors(input, { formula: anyFormula("50") })).toThrow(
        'Invalid formula: "50". Expected "76", "94" or "2000".'
      );
    });

    it("findNearestColor rejects an invalid formula even for an exact match", () => {
      expect(() => findNearestColor("#FFEBCD", { formula: anyFormula("50") })).toThrow(RangeError);
    });

    it("rejects an invalid formula even with an empty colorList", () => {
      expect(() => findNearestColor(input, { formula: anyFormula("50"), colorList: [] })).toThrow(RangeError);
      expect(() => findAllClosestColors(input, { formula: anyFormula("50"), colorList: [] })).toThrow(RangeError);
    });

    it("accepts every supported formula", () => {
      for (const formula of ["76", "94", "2000"] as const) {
        expect(() => findAllClosestColors(input, { formula })).not.toThrow();
        expect(() => findNearestColor(input, { formula })).not.toThrow();
      }
    });

    it("reports an invalid hex before an invalid formula", () => {
      expect(() => findAllClosestColors("#GGGGGG", { formula: anyFormula("50") })).toThrow(
        "Invalid color format. Please provide a valid hex color."
      );
    });
  });

  describe("count", () => {
    it.each([
      ["a negative integer", -1],
      ["a large negative integer", -100],
      ["a fraction", 2.5],
      ["NaN", NaN],
      ["Infinity", Infinity],
      ["-Infinity", -Infinity],
      ["a numeric string", "3"],
      ["null", null],
    ])("throws a RangeError for %s", (_, value) => {
      const call = () => findAllClosestColors(input, { count: value as number });
      expect(call).toThrow(RangeError);
      expect(call).toThrow(/^Invalid count: .*\. Expected a non-negative integer\.$/);
    });

    it("names the invalid value in the message", () => {
      expect(() => findAllClosestColors(input, { count: -1 })).toThrow(
        "Invalid count: -1. Expected a non-negative integer."
      );
    });

    it("accepts 0 and positive integers", () => {
      expect(findAllClosestColors(input, { count: 0 })).toEqual([]);
      expect(findAllClosestColors(input, { count: 1 })).toHaveLength(1);
    });

    it("treats an explicit undefined as the default of 5", () => {
      const options = { count: undefined } as unknown as { count: number };
      expect(findAllClosestColors(input, options)).toHaveLength(5);
    });

    it("is not validated when threshold is set, because it is ignored", () => {
      expect(() => findAllClosestColors(input, { threshold: 10, count: -1 })).not.toThrow();
      expect(findAllClosestColors(input, { threshold: 10, count: NaN })).toEqual(
        findAllClosestColors(input, { threshold: 10 })
      );
    });
  });

  describe("threshold", () => {
    it.each([
      ["a negative number", -1],
      ["a small negative number", -0.0001],
      ["NaN", NaN],
      ["-Infinity", -Infinity],
      ["a numeric string", "10"],
      ["null", null],
    ])("throws a RangeError for %s", (_, value) => {
      const call = () => findAllClosestColors(input, { threshold: value as number });
      expect(call).toThrow(RangeError);
      expect(call).toThrow(/^Invalid threshold: .*\. Expected a non-negative number\.$/);
    });

    it("names the invalid value in the message", () => {
      expect(() => findAllClosestColors(input, { threshold: -5 })).toThrow(
        "Invalid threshold: -5. Expected a non-negative number."
      );
    });

    it("is validated even when count is valid", () => {
      expect(() => findAllClosestColors(input, { threshold: -1, count: 3 })).toThrow(RangeError);
    });

    it("accepts 0, fractions and Infinity", () => {
      expect(() => findAllClosestColors(input, { threshold: 0 })).not.toThrow();
      expect(() => findAllClosestColors(input, { threshold: 12.5 })).not.toThrow();
      expect(findAllClosestColors(input, { threshold: Infinity })).toHaveLength(
        getColorListWithLab().length
      );
    });
  });
});
