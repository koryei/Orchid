import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, SupersimClient, type FetchLike } from "../src/client";

interface Sent {
  method: string;
  pathname: string;
}

function recordingFetch(sent: Sent[]): FetchLike {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    sent.push({ method: init?.method ?? "GET", pathname: url.pathname });
    return init?.method === "DELETE"
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
}

describe("table-driven dispatch", () => {
  test("every endpoint row maps to one callable method", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    const client = new SupersimClient() as unknown as Record<string, unknown>;
    for (const entry of SDK_ENDPOINTS) {
      const name = entry.operationId.charAt(0).toLowerCase() + entry.operationId.slice(1);
      expect(typeof client[name]).toBe("function");
    }
  });

  test("dispatches every row with its OpenAPI method and path", async () => {
    const sent: Sent[] = [];
    const client = new SupersimClient({ fetch: recordingFetch(sent) });
    const table = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const entry of SDK_ENDPOINTS) {
      const name = entry.operationId.charAt(0).toLowerCase() + entry.operationId.slice(1);
      const pathParams = [...entry.path.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(() => "PA1");
      const fn = table[name];
      await fn?.apply(client, [...pathParams, {}, {}]);
    }
    expect(sent).toHaveLength(SDK_ENDPOINTS.length);
    for (let i = 0; i < sent.length; i += 1) {
      const entry = SDK_ENDPOINTS[i];
      const expectedPath = (entry?.path ?? "").replace(/\{[A-Za-z0-9_]+\}/g, "PA1");
      expect(sent[i]?.method).toBe(entry?.method ?? "");
      expect(sent[i]?.pathname).toBe(expectedPath);
    }
  });
});
