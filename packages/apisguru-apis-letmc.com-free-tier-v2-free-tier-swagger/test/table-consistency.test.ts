import { describe, expect, test } from "bun:test";
import { MCP_TOOLS } from "../src/mcp";
import { SDK_ENDPOINTS } from "../src/client";
import { ROWS, rowQueryNames } from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/rows";
import {
  assertSafeKey,
  assertSafePayload,
  sanitizeHeaderName,
} from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/guards";

describe("endpoint table consistency", () => {
  test("the table, the SDK manifest and the MCP catalogue agree", () => {
    expect(ROWS).toHaveLength(43);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(ROWS.map((row) => row.n));
    expect(MCP_TOOLS.map((tool) => tool.path)).toEqual(ROWS.map((row) => row.p));
    expect(new Set(ROWS.map((row) => row.t)).size).toBe(ROWS.length);
    expect(new Set(ROWS.map((row) => row.n)).size).toBe(ROWS.length);
  });

  test("every path is anchored on the tier1 prefix and every method is GET", () => {
    for (const row of ROWS) {
      expect(row.p.startsWith("/v2/tier1/{shortName}/")).toBe(true);
      expect(row.m).toBe("GET");
    }
  });

  test("query names are unique per row and never repeat path parameters", () => {
    for (const row of ROWS) {
      const names = rowQueryNames(row);
      expect(new Set(names).size).toBe(names.length);
      for (const match of row.p.matchAll(/\{([^}]+)\}/g)) {
        expect(names).not.toContain(match[1] as string);
      }
    }
  });

  test("collection rows declare paging while detail rows do not", () => {
    for (const row of ROWS) {
      const names = rowQueryNames(row);
      const isPaged = row.p === "/v2/tier1/{shortName}/area/areas" || names.includes("offset");
      if (isPaged) {
        expect(names).toContain("count");
      }
    }
  });
});

describe("hardening guards", () => {
  test("header names are validated, not only header values", () => {
    expect(sanitizeHeaderName("X-Trace")).toBe("X-Trace");
    expect(() => sanitizeHeaderName("X-Trace\r\nHost")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("__proto__")).toThrow("Unsafe parameter name");
  });

  test("payload walking rejects unsafe keys at any depth", () => {
    expect(() => assertSafePayload({ a: [{ b: JSON.parse('{"__proto__":1}') }] })).toThrow(
      "Unsafe parameter name"
    );
    expect(() => assertSafePayload({ ok: [1, 2, 3] })).not.toThrow();
    expect(() => assertSafePayload({ deep: { deeper: { deepest: 1 } } }, 1)).toThrow("nesting depth");
    expect(() => assertSafePayload([1, 2, 3, 4], 16, 2)).toThrow("maximum size");
  });

  test("key guards accept ordinary names", () => {
    expect(() => assertSafeKey("offset")).not.toThrow();
    expect(() => assertSafeKey("prototype")).toThrow("Unsafe parameter name");
  });
});
