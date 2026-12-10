import { describe, expect, test } from "bun:test";
import { findPlaceholderMarkers } from "./placeholder-check";

const SOURCE_FILES = ["../src/client.ts", "../src/mcp.ts", "../src/index.ts"] as const;

describe("anti-slop", () => {
  test("package sources contain no placeholder markers", async () => {
    const sources: Record<string, string> = {};
    for (const file of SOURCE_FILES) {
      sources[file] = await Bun.file(new URL(file, import.meta.url)).text();
    }
    expect(findPlaceholderMarkers(sources)).toEqual([]);
  });

  test("the marker detector actually flags known violations", () => {
    const todo = ["const x = 1; // T", "ODO later"].join("");
    const looseType = ["function f(): an", "y { return 1; }"].join("");
    expect(findPlaceholderMarkers({ a: todo })).toEqual(["a"]);
    expect(findPlaceholderMarkers({ b: looseType })).toEqual(["b"]);
    expect(findPlaceholderMarkers({ c: "export const ok = true;" })).toEqual([]);
  });
});
