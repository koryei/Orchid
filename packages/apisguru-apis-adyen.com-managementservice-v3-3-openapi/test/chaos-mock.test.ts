/**
 * Shared helpers for the chaos suites, plus a self-check that the mock
 * server really does change behaviour from one request to the next.
 */
import { describe, expect, test } from "bun:test";
import { ManagementServiceClient } from "../src/client";
import type { ChaosServer } from "./chaos-mock";
import { jsonResponse, scriptedFetch, startChaosServer, textResponse } from "./chaos-mock";

async function withServer(handler: Parameters<typeof startChaosServer>[0], body: (server: ChaosServer) => Promise<void>): Promise<void> {
  const server = await startChaosServer(handler);
  try {
    await body(server);
  } finally {
    server.stop();
  }
}

describe("chaos mock server", () => {
  test("changes its answer on every request", async () => {
    await withServer(
      (_request, index) => (index === 0 ? textResponse("first", 500) : jsonResponse({ index })),
      async (server) => {
        const client = new ManagementServiceClient({ baseUrl: server.baseUrl, maxRetries: 0 });
        await expect(client.call("GET", "/me")).rejects.toThrow(/HTTP 500/);
        const second = await client.call<Record<string, unknown>>("GET", "/me");
        expect(second["index"]).toBe(1);
        expect(server.calls).toHaveLength(2);
        expect(server.calls[0]?.path).toBe("/v3/me");
      }
    );
  });

  test("records the method, query and body of each call", async () => {
    await withServer(
      () => jsonResponse({ ok: true }),
      async (server) => {
        const client = new ManagementServiceClient({ baseUrl: server.baseUrl });
        await client.call("PATCH", "/companies/{companyId}/webhooks/{webhookId}", {
          pathParams: { companyId: "COM1", webhookId: "WH1" },
          query: { pageSize: 2 },
          body: { active: true },
        });
        const call = server.calls[0];
        expect(call?.method).toBe("PATCH");
        expect(call?.path).toBe("/v3/companies/COM1/webhooks/WH1");
        expect(call?.query).toBe("?pageSize=2");
        expect(call?.body).toBe('{"active":true}');
        expect(call?.headers.get("Content-Type")).toBe("application/json");
      }
    );
  });

  test("scriptedFetch replays a script without sockets", async () => {
    const fetch = scriptedFetch((index) => (index === 0 ? textResponse("x", 503) : jsonResponse({ done: true })));
    const client = new ManagementServiceClient({ fetch, maxRetries: 1, maxRetryDelayMs: 1 });
    const res = await client.call<Record<string, unknown>>("GET", "/me");
    expect(res["done"]).toBe(true);
  });
});
