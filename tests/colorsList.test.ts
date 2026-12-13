import { describe, it, expect } from "vitest";
import { ColorList } from "../src/colorsList.js";
import { normalizeHex } from "../src/utils/hex.js";

/** Returns each key that appears more than once, with the names that share it. */
function findDuplicates(key: (color: { hex: string; name: string }) => string) {
  const seen = new Map<string, string[]>();
  for (const color of ColorList) {
    const k = key(color);
    seen.set(k, [...(seen.get(k) ?? []), color.name]);
  }
  return [...seen].filter(([, names]) => names.length > 1);
}

describe("ColorList", () => {
  it("has no duplicate hex codes", () => {
    expect(findDuplicates((c) => normalizeHex(c.hex))).toEqual([]);
  });

  it("has no duplicate names", () => {
    expect(findDuplicates((c) => c.name.trim().toLowerCase())).toEqual([]);
  });
});
