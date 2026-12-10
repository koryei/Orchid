import { describe, expect, test } from "bun:test";
import { ENDPOINT_ROWS } from "../src/endpoints";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("endpoint table", () => {
  test("every row parses into method, path and operation id", () => {
    expect(ENDPOINT_ROWS).toHaveLength(428);
    for (const row of ENDPOINT_ROWS) {
      const parts = row.split(" ");
      expect(parts).toHaveLength(3);
      expect(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(parts[0] ?? "")).toBe(true);
      expect((parts[1] ?? "").startsWith("/")).toBe(true);
      expect((parts[2] ?? "").length).toBeGreaterThan(0);
    }
  });

  test("SDK and MCP manifests are derived from the same table", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_ROWS.length);
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_ROWS.length);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/charge-metrics/data/charge-metrics",
      operationId: "GET_ChargeMetrics",
    });
  });
});
