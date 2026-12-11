import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  createChaosFetch,
  empty,
  hang,
  json,
  malformed,
  networkError,
  startChaosServer,
} from "./mock-chaos";

const SERVICE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "svc",
};

const PAYLOAD = { value: [{ name: "svc", type: "Microsoft.StorageSync/storageSyncServices" }] };

describe("chaos: rate limiting and backoff", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const { fetch, calls } = createChaosFetch([
      json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "1" }),
      json(PAYLOAD),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.storageSyncServicesListBySubscription({ subscriptionId: "sub" });
    expect(result).toEqual(PAYLOAD);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After uses the linear base delay", async () => {
    const { fetch, calls } = createChaosFetch([
      json({ error: { code: "TooManyRequests" } }, 429),
      json({ error: { code: "TooManyRequests" } }, 429),
      json(PAYLOAD),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 2 });
    await expect(client.operationsList()).resolves.toEqual(PAYLOAD);
    expect(calls).toHaveLength(3);
  });

  test("429 exhausts retries and surfaces the status with the parsed body", async () => {
    const throttled = json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
    const { fetch, calls } = createChaosFetch([throttled], throttled);
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(calls).toHaveLength(3);
  });

  test("Retry-After is capped so a hostile value cannot stall the client", async () => {
    const { fetch, calls } = createChaosFetch([json({}, 429, { "Retry-After": "86400" }), json(PAYLOAD)]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.operationsList();
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} outage is retried until the service recovers`, async () => {
      const { fetch, calls } = createChaosFetch([
        json({ error: { code: `Gateway${status}` } }, status),
        json({ error: { code: `Gateway${status}` } }, status),
        json(PAYLOAD),
      ]);
      const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
      await expect(client.operationsList()).resolves.toEqual(PAYLOAD);
      expect(calls).toHaveLength(3);
    });
  }

  test("501 is not treated as a transient outage", async () => {
    const { fetch, calls } = createChaosFetch([json({ error: { code: "NotSupported" } }, 501)]);
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(501);
    }
    expect(calls).toHaveLength(1);
  });

  test("network errors are retried before failing", async () => {
    const { fetch, calls } = createChaosFetch([
      networkError("ECONNRESET"),
      networkError("EAI_AGAIN"),
      json(PAYLOAD),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.operationsList()).resolves.toEqual(PAYLOAD);
    expect(calls).toHaveLength(3);
  });

  test("a persistent network error fails with the transport message", async () => {
    const { fetch, calls } = createChaosFetch([networkError("socket hang up")], networkError("socket hang up"));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("socket hang up");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: timeouts", () => {
  test("a hanging response aborts via the client timeout", async () => {
    const { fetch, calls } = createChaosFetch([hang()]);
    const client = new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("aborted");
    expect(calls).toHaveLength(1);
  });

  test("a hang that recovers on retry still resolves", async () => {
    const { fetch, calls } = createChaosFetch([hang(), json(PAYLOAD)]);
    const client = new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.operationsList()).resolves.toEqual(PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("caller abort rejects the in-flight request", async () => {
    const controller = new AbortController();
    const { fetch, calls } = createChaosFetch([hang(), json(PAYLOAD)]);
    const client = new OrchidClient({ fetch, timeoutMs: 5000, maxRetries: 0 });
    const pending = client.operationsList({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("a slow but in-budget response is not aborted", async () => {
    const fetchImpl: FetchLike = () =>
      new Promise((resolve) => {
        setTimeout(() => resolve(new Response(JSON.stringify(PAYLOAD), { status: 200 })), 30);
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5000 });
    await expect(client.operationsList()).resolves.toEqual(PAYLOAD);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 surfaces as an ApiError", async () => {
    const { fetch } = createChaosFetch([malformed('{"value": [')]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe('{"value": [');
    }
  });

  test("malformed JSON error body keeps the HTTP status", async () => {
    const { fetch } = createChaosFetch([malformed("<html>bad gateway</html>", 500)]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 delete resolves to undefined", async () => {
    const { fetch, calls } = createChaosFetch([empty(204)]);
    const client = new OrchidClient({ fetch });
    await expect(client.storageSyncServicesDelete(SERVICE_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("204 on a POST action resolves to undefined", async () => {
    const { fetch } = createChaosFetch([empty(204)]);
    const client = new OrchidClient({ fetch });
    await expect(
      client.cloudEndpointsRestoreheartbeat({ ...SERVICE_PARAMS, syncGroupName: "sg", cloudEndpointName: "cep" })
    ).resolves.toBeUndefined();
  });

  test("200 with an empty body resolves to undefined", async () => {
    const { fetch } = createChaosFetch([empty(200)]);
    const client = new OrchidClient({ fetch });
    await expect(client.workflowsAbort({ ...SERVICE_PARAMS, workflowId: "wf" })).resolves.toBeUndefined();
  });

  test("a JSON null body is preserved rather than dropped", async () => {
    const { fetch } = createChaosFetch([json(null)]);
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList()).resolves.toBeNull();
  });
});

describe("chaos: stateful server and concurrency", () => {
  test("a real Bun.serve mock replays 429 then 503 then success", async () => {
    const server = startChaosServer([
      { step: json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) },
      { step: json({ error: { code: "Unavailable" } }, 503) },
      { step: json(PAYLOAD) },
    ]);
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
      const result = await client.operationsList();
      expect(result).toEqual(PAYLOAD);
      expect(server.hits.count).toBe(3);
    } finally {
      server.stop();
    }
  });

  test("a real Bun.serve mock exercises the timeout path", async () => {
    const server = startChaosServer([{ step: json(PAYLOAD), delayMs: 300 }]);
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 40, maxRetries: 0 });
      await expect(client.operationsList()).rejects.toThrow();
    } finally {
      server.stop();
    }
  });

  test("mixed concurrent outcomes settle independently", async () => {
    const { fetch } = createChaosFetch([
      json(PAYLOAD),
      json({ error: { code: "Bad" } }, 400),
      empty(204),
      json(PAYLOAD),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const results = await Promise.allSettled([
      client.operationsList(),
      client.storageSyncServicesGet(SERVICE_PARAMS),
      client.storageSyncServicesDelete(SERVICE_PARAMS),
      client.workflowsListByStorageSyncService(SERVICE_PARAMS),
    ]);
    expect(results.map((entry) => entry.status)).toEqual(["fulfilled", "rejected", "fulfilled", "fulfilled"]);
  });

  test("retried GET requests stay body-less", async () => {
    const { fetch, calls } = createChaosFetch([json({}, 503), json(PAYLOAD)]);
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await client.operationsList();
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.method).toBe("GET");
      expect(call.body).toBeUndefined();
    }
  });

  test("a retried PUT resends the identical serialized body", async () => {
    const { fetch, calls } = createChaosFetch([json({}, 504), json({ name: "svc" })]);
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await client.storageSyncServicesCreate(SERVICE_PARAMS, { location: "westus", tags: { a: "b" } });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body).toBe(calls[1]?.body);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "westus", tags: { a: "b" } });
  });
});

describe("chaos: MCP edge cases", () => {
  test("MCP tool reports a retried 503 as an error result", async () => {
    const unavailable = json({ error: { code: "Unavailable" } }, 503);
    const { fetch } = createChaosFetch([unavailable], unavailable);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool serializes an empty 204 as null", async () => {
    const { fetch } = createChaosFetch([empty(204)]);
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sync_groups_delete");
    if (!tool) {
      throw new Error("sync_groups_delete tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, syncGroupName: "sg" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("MCP tool surfaces malformed JSON as an error result", async () => {
    const { fetch } = createChaosFetch([malformed()]);
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("MCP handler rejects an unsafe path parameter before any request", async () => {
    const { fetch, calls } = createChaosFetch([json(PAYLOAD)]);
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_sync_services_get");
    if (!tool) {
      throw new Error("storage_sync_services_get tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, subscriptionId: "../escape" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

afterAll(() => {
  expect(true).toBe(true);
});
