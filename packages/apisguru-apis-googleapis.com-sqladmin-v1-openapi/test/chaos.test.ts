import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaos, stopAll, type ChaosHarness, type ScriptedResponse } from "./chaos-harness";

const running: ChaosHarness[] = [];

function chaos(script: readonly ScriptedResponse[], fallback?: ScriptedResponse): ChaosHarness {
  const harness = startChaos(script, fallback);
  running.push(harness);
  return harness;
}

afterEach(() => {
  stopAll(running);
});

const RETRY = { baseDelayMs: 1, maxRetries: 3 } as const;
const GET_OP = { project: "p", operation: "op-1" } as const;
const INSTANCE = { project: "p", instance: "i-1" } as const;

async function elapsedOf(run: () => Promise<unknown>): Promise<number> {
  const started = performance.now();
  await run();
  return performance.now() - started;
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("waits for Retry-After before retrying and then succeeds", async () => {
    const server = chaos([
      { kind: "json", status: 429, body: { error: "rate limited" }, headers: { "Retry-After": "1" } },
      { kind: "json", body: { kind: "sql#operation", status: "DONE" } },
    ]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    const result = await client.getOperation(GET_OP);
    expect(result.status).toBe("DONE");
    expect(server.requests).toHaveLength(2);
  });

  test("honours the Retry-After delay instead of the base backoff", async () => {
    const server = chaos([
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "1" } },
      { kind: "json", body: { ok: true } },
    ]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const elapsed = await elapsedOf(() => client.getOperation(GET_OP));
    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(elapsed).toBeLessThan(3_000);
  });

  test("falls back to exponential backoff when Retry-After is not numeric", async () => {
    const server = chaos([
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "soon" } },
      { kind: "json", body: { ok: true } },
    ]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 5, maxRetries: 1 });
    const elapsed = await elapsedOf(() => client.getOperation(GET_OP));
    expect(elapsed).toBeLessThan(900);
    expect(server.requests).toHaveLength(2);
  });

  test("surfaces ApiError with status 429 once retries are exhausted", async () => {
    const server = chaos([], { kind: "json", status: 429, body: { error: "quota" }, headers: { "Retry-After": "0" } });
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getOperation(GET_OP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: "quota" });
    }
    expect(server.requests).toHaveLength(3);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries 502 then succeeds", async () => {
    const server = chaos([{ kind: "json", status: 502, body: {} }, { kind: "json", body: { ok: 1 } }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    await expect(client.getInstance(INSTANCE)).resolves.toEqual({ ok: 1 });
    expect(server.requests).toHaveLength(2);
  });

  test("retries 503 then succeeds", async () => {
    const server = chaos([{ kind: "json", status: 503, body: {} }, { kind: "json", body: { ok: 2 } }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    await expect(client.getInstance(INSTANCE)).resolves.toEqual({ ok: 2 });
  });

  test("retries 504 then succeeds", async () => {
    const server = chaos([{ kind: "json", status: 504, body: {} }, { kind: "json", body: { ok: 3 } }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    await expect(client.getInstance(INSTANCE)).resolves.toEqual({ ok: 3 });
  });

  test("rides out a mixed 502/503/504 gateway storm", async () => {
    const server = chaos([
      { kind: "json", status: 502, body: {} },
      { kind: "json", status: 503, body: {} },
      { kind: "json", status: 504, body: {} },
      { kind: "json", body: { kind: "sql#operation", status: "DONE" } },
    ]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    const op = await client.restartInstance(INSTANCE);
    expect(op.status).toBe("DONE");
    expect(server.requests).toHaveLength(4);
  });

  test("does not retry a 500 or a 401", async () => {
    const server = chaos([{ kind: "json", status: 500, body: {} }, { kind: "json", status: 401, body: {} }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    const internal = await client.getInstance(INSTANCE).catch((err: unknown) => err);
    expect(internal instanceof ApiError && internal.status === 500).toBe(true);
    const unauthorized = await client.getInstance(INSTANCE).catch((err: unknown) => err);
    expect(unauthorized instanceof ApiError && unauthorized.status === 401).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  test("replays method, path and body on every retry attempt", async () => {
    const server = chaos([
      { kind: "json", status: 503, body: {} },
      { kind: "json", status: 503, body: {} },
      { kind: "json", body: { kind: "sql#operation" } },
    ]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    await client.insertInstance({ project: "p", body: { name: "db-1" } });
    expect(server.requests).toHaveLength(3);
    for (const request of server.requests) {
      expect(request.method).toBe("POST");
      expect(request.path).toBe("/v1/projects/p/instances");
      expect(request.body).toBe('{"name":"db-1"}');
    }
  });
});

describe("chaos: timeouts via AbortController", () => {
  test("aborts a hanging request and recovers on retry", async () => {
    const server = chaos([{ kind: "hang", ms: 80 }, { kind: "json", body: { ok: true } }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getInstance(INSTANCE)).resolves.toEqual({ ok: true });
    expect(server.requests).toHaveLength(2);
  });

  test("rejects with an abort error when the attempt times out", async () => {
    const server = chaos([{ kind: "hang", ms: 80 }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 15, baseDelayMs: 1, maxRetries: 0 });
    const error = await client.getInstance(INSTANCE).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    const name = error instanceof Error ? error.name : "";
    expect(/abort/i.test(message) || /abort/i.test(name)).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("stops retrying as soon as the caller aborts", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      controller.abort();
      throw new Error("aborted by caller");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 5, baseDelayMs: 1 });
    await expect(client.listFlags({ signal: controller.signal })).rejects.toThrow("aborted by caller");
    expect(calls).toBe(1);
  });

  test("retries a network failure and then succeeds", async () => {
    const server = chaos([{ kind: "json", body: { ok: true } }]);
    const realFetch = globalThis.fetch;
    let failures = 1;
    const flaky: FetchLike = async (input, init) => {
      if (failures > 0) {
        failures -= 1;
        throw new Error("ECONNRESET");
      }
      return realFetch(input, init);
    };
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: flaky, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getInstance(INSTANCE)).resolves.toEqual({ ok: true });
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: malformed JSON and empty bodies", () => {
  test("rejects malformed JSON on a 200 without retrying", async () => {
    const server = chaos([{ kind: "text", status: 200, text: '{"truncated":' }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    const error = await client.getInstance(INSTANCE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
    expect(server.requests).toHaveLength(1);
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const server = chaos([{ kind: "text", status: 400, text: "<html>bad gateway</html>" }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    const error = await client.getInstance(INSTANCE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("normalises an empty 204 to an empty object and keeps serving later calls", async () => {
    const server = chaos([{ kind: "empty", status: 204 }, { kind: "json", body: { ok: true } }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    const empty = await client.deleteInstance(INSTANCE);
    expect(empty).toEqual({});
    await expect(client.getInstance(INSTANCE)).resolves.toEqual({ ok: true });
  });

  test("retries an empty 503 body and then succeeds", async () => {
    const server = chaos([{ kind: "empty", status: 503 }, { kind: "json", body: { ok: true } }]);
    const client = new OrchidClient({ baseUrl: server.baseUrl, ...RETRY });
    await expect(client.getInstance(INSTANCE)).resolves.toEqual({ ok: true });
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("tool result reports the exhausted 503 status", async () => {
    const server = chaos([], { kind: "json", status: 503, body: { error: "down" } });
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
    const result = await mcp.callTool("sql_instances_get", INSTANCE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  test("tool call survives a 429 and returns the decoded payload", async () => {
    const server = chaos([
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } },
      { kind: "json", body: { items: [{ name: "db-1" }] } },
    ]);
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 }));
    const result = await mcp.callTool("sql_instances_list", { project: "p" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ items: [{ name: "db-1" }] });
    expect(server.requests).toHaveLength(2);
  });

  test("tool validates input before touching the network", async () => {
    const server = chaos([]);
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("sql_instances_get", { project: "p" });
    expect(result.isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });
});

describe("chaos: concurrent load against a flaky upstream", () => {
  test("three concurrent calls all settle while the server interleaves 429 and 503", async () => {
    const script: ScriptedResponse[] = [
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } },
      { kind: "json", body: { n: 1 } },
      { kind: "json", status: 503, body: {} },
      { kind: "json", body: { n: 2 } },
      { kind: "json", body: { n: 3 } },
    ];
    const server = chaos(script);
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 3 });
    const results = await Promise.all([
      client.getInstance(INSTANCE),
      client.getInstance(INSTANCE),
      client.getInstance(INSTANCE),
    ]);
    expect(results.map((entry) => entry.n).sort()).toEqual([1, 2, 3]);
    expect(server.requests).toHaveLength(5);
  });
});
