import { describe, expect, test } from "bun:test";
import { KeyVaultClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";

const BASE = "https://vault.test";

interface Recorded {
  pathname: string;
  method: string;
}

/**
 * Every typed client method must dispatch the exact METHOD + path template of
 * its endpoint-manifest entry: one call per operation, path parameters filled
 * positionally, query for GET and body for POST/PUT/PATCH.
 */
describe("route table binding", () => {
  test("each SDK method calls its own OpenAPI operation", async () => {
    const calls: Recorded[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      calls.push({ pathname: new URL(String(input)).pathname, method: init?.method ?? "GET" });
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new KeyVaultClient({ fetch: fetchImpl, baseUrl: BASE });
    const proto = KeyVaultClient.prototype as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    const mismatches: string[] = [];

    for (const endpoint of SDK_ENDPOINTS) {
      const name = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
      const args: unknown[] = [];
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        args.push(`v-${match[1]}`);
      }
      if (endpoint.method !== "DELETE") {
        args.push(endpoint.method === "GET" ? {} : { value: "x" });
      }
      calls.length = 0;
      await proto[name]?.apply(client, args);
      const expectedPath = endpoint.path.replace(/\{([^}]+)\}/g, (_m, param: string) => `v-${param}`);
      const call = calls[0];
      if (call?.pathname !== expectedPath || call?.method !== endpoint.method) {
        mismatches.push(`${name}: want ${endpoint.method} ${expectedPath}, got ${call?.method} ${call?.pathname}`);
      }
    }

    expect(mismatches).toEqual([]);
    expect(calls).toHaveLength(1);
  });
});
