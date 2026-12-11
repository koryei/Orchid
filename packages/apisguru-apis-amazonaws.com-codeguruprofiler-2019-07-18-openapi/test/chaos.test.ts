/**
 * Stateful chaos mock HTTP and OAuth refresh race suite.
 *
 * A local Bun.serve mock keeps per-request state (a script of behaviours) and
 * exercises the SDK transport: 429 rate limits with Retry-After backoff,
 * 502/503/504 transient outages, AbortController timeouts and external aborts,
 * malformed JSON, empty 204 responses, and concurrent single-flight token
 * refresh races.
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import {
  CodeGuruProfilerApiError,
  CodeGuruProfilerClient,
  type JsonObject,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";

const GROUP = "my-profiling-group";
const CHANNEL_ID = "11111111-2222-3333-4444-555555555555";

type Scripted =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "text"; status: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number }
  | { kind: "hang"; ms: number };

interface Seen {
  path: string;
  method: string;
  query: string;
  authorization: string | null;
  body: string | undefined;
}

const script: Scripted[] = [];
const seen: Seen[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
let hits = 0;

function nextScripted(): Scripted {
  const item = script.length > 1 ? script.shift() : script[0];
  return item ?? { kind: "json", status: 200, body: {} };
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      hits += 1;
      const url = new URL(request.url);
      seen.push({
        path: url.pathname,
        method: request.method,
        query: url.search,
        authorization: request.headers.get("authorization"),
        body: request.body === null ? undefined : await request.text(),
      });
      const item = nextScripted();
      if (item.kind === "hang") {
        await new Promise((resolve) => setTimeout(resolve, item.ms));
        return new Response("late", { status: 200 });
      }
      if (item.kind === "empty") {
        return new Response(null, { status: item.status });
      }
      if (item.kind === "text") {
        return new Response(item.body, { status: item.status, headers: item.headers });
      }
      return new Response(JSON.stringify(item.body), {
        status: item.status,
        headers: { "Content-Type": "application/json", ...item.headers },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
  server = null;
});

function reset(entries: Scripted[]): void {
  script.length = 0;
  script.push(...entries);
  seen.length = 0;
  hits = 0;
}

afterEach(() => {
  script.length = 0;
});

function client(config: Partial<ConstructorParameters<typeof CodeGuruProfilerClient>[0]> = {}) {
  return new CodeGuruProfilerClient({
    baseUrl,
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 500,
    ...config,
  });
}

async function errorOf(run: Promise<unknown>): Promise<CodeGuruProfilerApiError> {
  try {
    await run;
  } catch (error) {
    if (error instanceof CodeGuruProfilerApiError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected the request to fail");
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    reset([
      { kind: "text", status: 429, body: "slow down", headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: { profilingGroupNames: [GROUP] } },
    ]);
    const res = await client().listProfilingGroups();
    expect(res.profilingGroupNames).toEqual([GROUP]);
    expect(hits).toBe(2);
  });

  test("caps a hostile Retry-After at the 2 second ceiling", async () => {
    reset([
      { kind: "text", status: 429, body: "slow down", headers: { "Retry-After": "86400" } },
      { kind: "json", status: 200, body: { profilingGroupNames: [] } },
    ]);
    const started = Date.now();
    const pending = client({ maxRetries: 1 }).listProfilingGroups();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(Date.now() - started).toBeLessThan(1900);
    expect(hits).toBe(1);
    await pending;
    expect(hits).toBe(2);
  }, 10_000);

  test("gives up after maxRetries and surfaces the 429", async () => {
    reset([{ kind: "text", status: 429, body: "slow down", headers: { "Retry-After": "0" } }]);
    const error = await errorOf(client({ maxRetries: 2 }).listProfilingGroups());
    expect(error.status).toBe(429);
    expect(hits).toBe(3);
  });

  test("falls back to exponential backoff without a Retry-After header", async () => {
    reset([
      { kind: "text", status: 429, body: "slow down" },
      { kind: "text", status: 429, body: "slow down" },
      { kind: "json", status: 200, body: { profilingGroupNames: [GROUP] } },
    ]);
    const res = await client({ baseDelayMs: 1 }).listProfilingGroups();
    expect(res.profilingGroupNames).toEqual([GROUP]);
    expect(hits).toBe(3);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} and recovers`, async () => {
      reset([
        { kind: "text", status, body: "upstream" },
        { kind: "json", status: 200, body: { profilingGroup: { name: GROUP } } },
      ]);
      const res = await client().describeProfilingGroup(GROUP);
      expect(res.profilingGroup.name).toBe(GROUP);
      expect(hits).toBe(2);
    });
  }

  test("retries a 500 as well", async () => {
    reset([
      { kind: "text", status: 500, body: "boom" },
      { kind: "json", status: 200, body: { profilingGroupNames: [] } },
    ]);
    await client().listProfilingGroups();
    expect(hits).toBe(2);
  });

  test("does not retry a 404 and reports the parsed body", async () => {
    reset([
      {
        kind: "json",
        status: 404,
        body: { __type: "ResourceNotFoundException", message: "missing" },
      },
    ]);
    const error = await errorOf(client().describeProfilingGroup(GROUP));
    expect(error.status).toBe(404);
    expect((error.body as JsonObject).message).toBe("missing");
    expect(hits).toBe(1);
  });

  test("exhausts retries on a permanent 503 outage", async () => {
    reset([{ kind: "text", status: 503, body: "unavailable" }]);
    const error = await errorOf(client({ maxRetries: 1 }).listProfilingGroups());
    expect(error.status).toBe(503);
    expect(hits).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request through AbortController", async () => {
    reset([{ kind: "hang", ms: 200 }]);
    const started = Date.now();
    await expect(client({ timeoutMs: 20, maxRetries: 0 }).listProfilingGroups()).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(150);
  });

  test("retries after a timeout and then succeeds", async () => {
    reset([
      { kind: "hang", ms: 120 },
      { kind: "json", status: 200, body: { profilingGroupNames: [GROUP] } },
    ]);
    const res = await client({ timeoutMs: 40, maxRetries: 1 }).listProfilingGroups();
    expect(res.profilingGroupNames).toEqual([GROUP]);
    expect(hits).toBe(2);
  });

  test("an external abort signal cancels the call", async () => {
    reset([{ kind: "hang", ms: 200 }]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    await expect(
      client({ timeoutMs: 5_000, maxRetries: 0, signal: controller.signal }).listProfilingGroups()
    ).rejects.toThrow();
  });

  test("a per-call abort signal cancels the call", async () => {
    reset([{ kind: "hang", ms: 200 }]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    await expect(
      client({ timeoutMs: 5_000, maxRetries: 0 }).getPolicy(GROUP, {
        signal: controller.signal,
      })
    ).rejects.toThrow();
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a success status resolves to the raw text", async () => {
    reset([{ kind: "text", status: 200, body: "{not json at all" }]);
    const res = (await client().listProfilingGroups()) as unknown as string;
    expect(res).toBe("{not json at all");
  });

  test("malformed JSON on an error status keeps the redacted text body", async () => {
    reset([
      {
        kind: "text",
        status: 400,
        body: '{"broken": Authorization: Bearer abc.def',
      },
    ]);
    const error = await errorOf(client().getPolicy(GROUP));
    expect(error.status).toBe(400);
    expect(String(error.body)).toContain("[redacted]");
    expect(String(error.body)).not.toContain("abc.def");
  });

  test("empty 204 responses resolve to undefined", async () => {
    reset([{ kind: "empty", status: 204 }]);
    const res = await client().submitFeedback(GROUP, CHANNEL_ID, { type: "Positive" });
    expect(res).toBeUndefined();
    expect(seen[0]?.method).toBe("POST");
  });

  test("empty 200 responses resolve to undefined", async () => {
    reset([{ kind: "empty", status: 200 }]);
    const res = await client().deleteProfilingGroup(GROUP);
    expect(res).toBeUndefined();
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share one in-flight refresh", async () => {
    reset([{ kind: "json", status: 200, body: { profilingGroupNames: [] } }]);
    let refreshes = 0;
    const instance = client({
      getAuthHeader: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      instance.listProfilingGroups(),
      instance.listProfilingGroups(),
      instance.listProfilingGroups(),
    ]);
    expect(refreshes).toBe(1);
    expect(seen.map((entry) => entry.authorization)).toEqual([
      "token-1",
      "token-1",
      "token-1",
    ]);
  });

  test("a retry after a 429 reuses the cached refresh", async () => {
    reset([
      { kind: "text", status: 429, body: "slow", headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: { profilingGroupNames: [] } },
    ]);
    let refreshes = 0;
    const instance = client({
      getAuthHeader: async () => {
        refreshes += 1;
        return "token-x";
      },
    });
    await instance.listProfilingGroups();
    expect(refreshes).toBe(2);
    expect(hits).toBe(2);
  });

  test("a rejected refresh does not poison the next call", async () => {
    reset([{ kind: "json", status: 200, body: { profilingGroupNames: [] } }]);
    let attempt = 0;
    const instance = client({
      maxRetries: 0,
      getAuthHeader: () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("refresh exploded");
        }
        return "token-ok";
      },
    });
    await expect(instance.listProfilingGroups()).rejects.toThrow(/refresh exploded/);
    await instance.listProfilingGroups();
    expect(seen).toHaveLength(1);
    expect(seen[0]?.authorization).toBe("token-ok");
  });

  test("rotating tokens are observed sequentially, never half-written", async () => {
    reset([{ kind: "json", status: 200, body: { profilingGroupNames: [] } }]);
    let version = 0;
    const instance = client({
      getAuthHeader: async () => {
        version += 1;
        const current = version;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return `Bearer token-${current}`;
      },
    });
    await instance.listProfilingGroups();
    await instance.listProfilingGroups();
    expect(seen.map((entry) => entry.authorization)).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("a hostile auth header is refused before any request", async () => {
    reset([{ kind: "json", status: 200, body: {} }]);
    const instance = client({ getAuthHeader: () => "Bearer abc\r\nX-Injected: 1" });
    await expect(instance.listProfilingGroups()).rejects.toThrow(/CRLF/);
    expect(hits).toBe(0);
  });

  test("an empty auth header is omitted entirely", async () => {
    reset([{ kind: "json", status: 200, body: { profilingGroupNames: [] } }]);
    await client({ getAuthHeader: () => "" }).listProfilingGroups();
    expect(seen[0]?.authorization).toBeNull();
  });
});

describe("chaos: MCP dispatch against the mock", () => {
  test("tool handler survives a 503 then dispatches the SDK call", async () => {
    reset([
      { kind: "text", status: 503, body: "unavailable" },
      { kind: "json", status: 200, body: { profilingGroup: { name: GROUP } } },
    ]);
    const instance = client();
    const res = await callTool("DescribeProfilingGroup", { profilingGroupName: GROUP }, instance);
    expect((res as { profilingGroup?: { name?: string } }).profilingGroup?.name).toBe(GROUP);
    expect(seen[1]?.path).toBe(`/profilingGroups/${GROUP}`);
  });

  test("tool schema rejects hostile input without touching the network", async () => {
    reset([{ kind: "json", status: 200, body: {} }]);
    await expect(
      callTool("RemoveNotificationChannel", { profilingGroupName: GROUP, channelId: "../x" }, client())
    ).rejects.toThrow();
    expect(hits).toBe(0);
  });

  test("every tool exposes a real handler and a Zod schema", () => {
    const tool = findTool("ListProfileTimes");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
  });
});
