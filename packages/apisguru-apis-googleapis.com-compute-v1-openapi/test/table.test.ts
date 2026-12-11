import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, endpointById } from "../src/client";

/**
 * Table-driven smoke test: every operation is reproducible from its row, i.e.
 * its path template can be filled and sent through the generic request function.
 */
describe("table-driven SDK", () => {
  const client = new OrchidClient({ baseUrl: "https://example.test/compute/v1", maxRetries: 0 });

  test("every row resolves to a client endpoint and a concrete URL", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    for (const spec of SDK_ENDPOINTS) {
      expect(endpointById(spec.operationId)).toBe(spec);
      const params: Record<string, string> = {};
      for (const match of spec.path.matchAll(/\{([^}]+)\}/g)) {
        params[String(match[1])] = "sample";
      }
      const expanded = client.expandPath(spec.path, params);
      expect(expanded.startsWith("/")).toBe(true);
      expect(expanded.includes("{")).toBe(false);
      const url = client.buildUrl(expanded, { alt: "json" });
      expect(url.origin).toBe("https://example.test");
      expect(url.searchParams.get("alt")).toBe("json");
    }
  });

  test("a representative GET and POST row dispatch the right HTTP verbs", async () => {
    const calls: string[] = [];
    const recording = new OrchidClient({
      baseUrl: "https://example.test/compute/v1",
      maxRetries: 0,
      fetch: async (input, init) => {
        calls.push(`${String(init?.method ?? "GET")} ${new URL(String(input)).pathname}`);
        return Response.json({ ok: true });
      },
    });
    const list = SDK_ENDPOINTS.find((spec) => spec.method === "GET");
    const insert = SDK_ENDPOINTS.find((spec) => spec.method === "POST");
    expect(list).toBeDefined();
    expect(insert).toBeDefined();
    if (!list || !insert) {
      return;
    }
    const fill = (path: string): Record<string, string> => {
      const params: Record<string, string> = {};
      for (const match of path.matchAll(/\{([^}]+)\}/g)) {
        params[String(match[1])] = "sample";
      }
      return params;
    };
    await recording.call(list.operationId, { pathParams: fill(list.path) });
    await recording.call(insert.operationId, { pathParams: fill(insert.path), body: { name: "x" } });
    expect(calls[0]?.startsWith("GET ")).toBe(true);
    expect(calls[1]?.startsWith("POST ")).toBe(true);
  });
});
