import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  emptyResponse,
  hangingResponse,
  jsonResponse,
  startMockServer,
  textResponse,
  type MockHandler,
  type MockServer,
} from "./mock-server";

const SCOPE = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "sss",
  syncGroupName: "sg",
};

const SERVICE = { location: "westus", name: "sss", properties: { storageSyncServiceStatus: 0 } };

let active: MockServer | null = null;

function serve(handlers: readonly MockHandler[]): MockServer {
  active = startMockServer(handlers);
  return active;
}

function clientFor(server: MockServer, extra: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.baseUrl,
    fetch: globalThis.fetch,
    maxRetries: extra.maxRetries ?? 2,
    baseDelayMs: extra.baseDelayMs ?? 2,
    timeoutMs: extra.timeoutMs ?? 2_000,
  });
}

afterEach(() => {
  active?.stop();
  active = null;
});

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds before retrying a single sync group read", async () => {
    const server = serve([
      () => jsonResponse({ code: "429", message: "slow down" }, 429, { "Retry-After": "1" }),
      () => jsonResponse({ name: "sg" }),
    ]);
    const started = Date.now();
    const result = await clientFor(server).syncGroupsGet(SCOPE);
    const elapsed = Date.now() - started;
    expect(result).toEqual({ name: "sg" });
    expect(server.count()).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After at the 2 second ceiling", async () => {
    const server = serve([
      () => jsonResponse({ code: "429" }, 429, { "Retry-After": "3600" }),
      () => jsonResponse({ name: "sg" }),
    ]);
    const started = Date.now();
    await clientFor(server).syncGroupsGet(SCOPE);
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(server.count()).toBe(2);
  });

  test("falls back to exponential backoff when Retry-After is missing", async () => {
    const server = serve([
      () => jsonResponse({ code: "429" }, 429),
      () => jsonResponse({ code: "429" }, 429),
      () => jsonResponse({ name: "sg" }),
    ]);
    const result = await clientFor(server, { maxRetries: 2, baseDelayMs: 5 }).syncGroupsGet(SCOPE);
    expect(result).toEqual({ name: "sg" });
    expect(server.count()).toBe(3);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    const server = serve([() => jsonResponse({ code: "429" }, 429, { "Retry-After": "0" })]);
    const error = await clientFor(server, { maxRetries: 1 })
      .syncGroupsGet(SCOPE)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(server.count()).toBe(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then succeeds`, async () => {
      const server = serve([
        () => jsonResponse({ code: String(status) }, status),
        () => jsonResponse({ code: String(status) }, status),
        () => jsonResponse(SERVICE),
      ]);
      const result = await clientFor(server, { maxRetries: 2 }).storageSyncServicesGet({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        storageSyncServiceName: "sss",
      });
      expect(result).toEqual(SERVICE);
      expect(server.count()).toBe(3);
    });
  }

  test("recovers when the outage alternates between 503 and 504", async () => {
    const server = serve([
      () => jsonResponse({}, 503),
      () => jsonResponse({}, 504),
      () => jsonResponse({}, 502),
      () => jsonResponse({ value: [] }),
    ]);
    const result = await clientFor(server, { maxRetries: 3 }).operationsList();
    expect(result).toEqual({ value: [] });
    expect(server.count()).toBe(4);
  });

  test("does not retry a 404 and reports the parsed error body", async () => {
    const server = serve([() => jsonResponse({ error: { code: "NotFound", message: "gone" } }, 404)]);
    const error = await clientFor(server, { maxRetries: 3 })
      .syncGroupsGet(SCOPE)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound", message: "gone" } });
    }
    expect(server.count()).toBe(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after timeoutMs and retries", async () => {
    const server = serve([() => hangingResponse(400), () => jsonResponse({ value: [] })]);
    const started = Date.now();
    const result = await clientFor(server, { timeoutMs: 60, maxRetries: 1, baseDelayMs: 1 }).operationsList();
    expect(result).toEqual({ value: [] });
    expect(Date.now() - started).toBeLessThan(1_500);
    expect(server.count()).toBe(2);
  });

  test("rejects with an abort error when every attempt times out", async () => {
    const server = serve([() => hangingResponse(400)]);
    const error = await clientFor(server, { timeoutMs: 40, maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.count()).toBe(1);
  });

  test("propagates a caller abort signal to the transport", async () => {
    const server = serve([() => hangingResponse(400)]);
    const controller = new AbortController();
    const promise = clientFor(server, { timeoutMs: 5_000, maxRetries: 0 }).operationsList({
      signal: controller.signal,
    });
    controller.abort();
    const error = await promise.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const server = serve([() => textResponse('{"value": [', 200)]);
    await expect(clientFor(server, { maxRetries: 0 }).operationsList()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("returns the raw text body when an error response is not JSON", async () => {
    const server = serve([() => textResponse("<html>gateway exploded</html>", 500)]);
    const error = await clientFor(server, { maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway exploded</html>");
    }
  });

  test("treats an empty 204 as undefined and an empty 200 as undefined", async () => {
    const server = serve([() => emptyResponse(204), () => emptyResponse(200)]);
    const client = clientFor(server, { maxRetries: 0 });
    await expect(client.syncGroupsDelete(SCOPE)).resolves.toBeUndefined();
    await expect(client.operationsList()).resolves.toBeUndefined();
    expect(server.count()).toBe(2);
  });

  test("accepts a 202 accepted action with no body", async () => {
    const server = serve([() => emptyResponse(202)]);
    await expect(clientFor(server, { maxRetries: 0 }).workflowsAbort({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      storageSyncServiceName: "sss",
      workflowId: "wf",
    })).resolves.toBeUndefined();
  });

  test("survives a JSON null body", async () => {
    const server = serve([() => textResponse("null", 200)]);
    await expect(clientFor(server, { maxRetries: 0 }).operationsList()).resolves.toBeNull();
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("reports a retried 503 outage as a tool error with the status prefix", async () => {
    const server = serve([() => jsonResponse({ code: "503" }, 503)]);
    const server3000 = createMcpServer(clientFor(server, { maxRetries: 1 }));
    const result = await server3000.callTool("sync_groups_get", SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.count()).toBe(2);
  });

  test("returns parsed JSON text for a successful tool call over the mock", async () => {
    const server = serve([() => jsonResponse({ name: "sg", properties: { syncGroupStatus: "0" } })]);
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("sync_groups_get", SCOPE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "sg",
      properties: { syncGroupStatus: "0" },
    });
    expect(server.requests[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
  });
});
