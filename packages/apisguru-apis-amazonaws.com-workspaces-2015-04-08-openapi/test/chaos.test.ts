import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  WorkspacesApiError,
  WorkspacesClient,
  type JsonObject,
  type WorkspacesClientConfig,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";

interface Hit {
  readonly url: string;
  readonly target: string | null;
  readonly body: string;
  readonly signal: AbortSignal;
}

type Responder = (hit: Hit, index: number) => Response | Promise<Response> | undefined;

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let hits: Hit[] = [];
let responder: Responder | null = null;
let fallback: () => Response = () => json({});

function json(value: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

function makeClient(overrides: WorkspacesClientConfig = {}): WorkspacesClient {
  return new WorkspacesClient({ baseUrl, ...overrides });
}

function hitAt(index: number): Hit {
  const hit = hits[index];
  if (hit === undefined) {
    throw new Error(`no request recorded at index ${index}`);
  }
  return hit;
}

/** Resolves early when the client aborts the connection, like a real socket. */
function hang(hit: Hit, ms: number): Promise<Response> {
  return new Promise<Response>((resolve) => {
    const timer = setTimeout(() => resolve(json({ late: true })), ms);
    hit.signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve(json({ aborted: true }, 499));
    });
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const body = await req.text();
      const hit: Hit = {
        url: req.url,
        target: req.headers.get("X-Amz-Target"),
        body,
        signal: req.signal,
      };
      hits.push(hit);
      const index = hits.length - 1;
      const custom = responder === null ? undefined : await responder(hit, index);
      return custom ?? fallback();
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  hits = [];
  responder = null;
  fallback = () => json({});
});

describe("chaos: rate limiting and transient outages", () => {
  test("retries a 429 after Retry-After and then succeeds", async () => {
    responder = (_hit, index) =>
      index === 0
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ TagList: [{ Key: "team", Value: "platform" }] });
    const client = makeClient({ maxRetries: 2 });
    const started = performance.now();
    const res = await client.describeTags({ ResourceId: "ws-1" });
    const elapsed = performance.now() - started;
    expect(res.TagList?.[0]?.Key).toBe("team");
    expect(hits).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("honours a fractional Retry-After delay", async () => {
    responder = (_hit, index) => (index === 0 ? json({}, 429, { "Retry-After": "0.12" }) : json({ Ok: true }));
    const client = makeClient({ maxRetries: 1 });
    const started = performance.now();
    await client.describeAccount();
    expect(performance.now() - started).toBeGreaterThanOrEqual(100);
    expect(hits).toHaveLength(2);
  });

  test("surfaces the throttling error once retries are exhausted", async () => {
    responder = () => json({ __type: "com.amazon#ThrottlingException" }, 429, { "Retry-After": "0" });
    const client = makeClient({ maxRetries: 2 });
    let caught: unknown;
    try {
      await client.describeAccount();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(WorkspacesApiError);
    const apiError = caught as WorkspacesApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.code).toBe("ThrottlingException");
    expect(hits).toHaveLength(3);
  });

  test("falls back to linear backoff on a negative Retry-After", async () => {
    responder = (_hit, index) => (index === 0 ? json({}, 429, { "Retry-After": "-1" }) : json({}));
    const client = makeClient({ maxRetries: 1 });
    const started = performance.now();
    await client.describeAccount();
    expect(performance.now() - started).toBeGreaterThanOrEqual(40);
    expect(hits).toHaveLength(2);
  });

  for (const status of [502, 503, 504]) {
    test(`retries a transient ${status} and recovers`, async () => {
      responder = (_hit, index) =>
        index === 0
          ? new Response("upstream down", { status, headers: { "Retry-After": "0" } })
          : json({ IpGroups: [] });
      const client = makeClient({ maxRetries: 2 });
      const res = await client.describeIpGroups({ MaxResults: 5 });
      expect(res.IpGroups).toEqual([]);
      expect(hits).toHaveLength(2);
    });
  }

  test("stops after maxRetries on a persistent 502", async () => {
    fallback = () => new Response("bad gateway", { status: 502 });
    const client = makeClient({ maxRetries: 2 });
    await expect(client.restoreWorkspace({ WorkspaceId: "ws-1" })).rejects.toBeInstanceOf(WorkspacesApiError);
    expect(hits).toHaveLength(3);
  });

  test("retries a 500 and then succeeds", async () => {
    responder = (_hit, index) => (index === 0 ? json({}, 500) : json({ DedicatedTenancySupport: "ENABLED" }));
    const client = makeClient({ maxRetries: 1 });
    const res = await client.describeAccount();
    expect(res.DedicatedTenancySupport).toBe("ENABLED");
    expect(hits).toHaveLength(2);
  });

  test("replays the same target header and body on every attempt", async () => {
    responder = (_hit, index) => (index === 0 ? json({}, 503, { "Retry-After": "0" }) : json({}));
    const client = makeClient({ maxRetries: 1 });
    await client.createTags({ ResourceId: "ws-1", Tags: [{ Key: "env", Value: "prod" }] });
    expect(hits).toHaveLength(2);
    expect(hitAt(1).body).toBe(hitAt(0).body);
    expect(hitAt(0).target).toBe("WorkspacesService.CreateTags");
    expect(hitAt(1).target).toBe("WorkspacesService.CreateTags");
    expect((JSON.parse(hitAt(1).body) as JsonObject).ResourceId).toBe("ws-1");
  });

  test("keeps pagination query parameters across a retry", async () => {
    responder = (_hit, index) => (index === 0 ? json({}, 429, { "Retry-After": "0" }) : json({ NextToken: "t2" }));
    const client = makeClient({ maxRetries: 1 });
    const res = await client.describeWorkspaces({ Limit: 3, NextToken: "t1" });
    expect(res.NextToken).toBe("t2");
    expect(hits).toHaveLength(2);
    expect(hitAt(0).url).toContain("Limit=3");
    expect(hitAt(1).url).toContain("NextToken=t1");
  });

  test("does not retry a non-retryable 400", async () => {
    fallback = () => json({ __type: "InvalidParameterValuesException" }, 400);
    const client = makeClient({ maxRetries: 3 });
    await expect(client.describeAccount()).rejects.toBeInstanceOf(WorkspacesApiError);
    expect(hits).toHaveLength(1);
  });

  test("independent concurrent calls retry on their own", async () => {
    const attempts = new Map<string, number>();
    responder = (hit) => {
      const key = hit.body;
      const seen = (attempts.get(key) ?? 0) + 1;
      attempts.set(key, seen);
      return seen === 1 ? json({}, 503, { "Retry-After": "0" }) : json({ Ok: key });
    };
    const client = makeClient({ maxRetries: 1 });
    const results = await Promise.all(["a", "b", "c"].map((id) => client.describeTags({ ResourceId: id })));
    expect(results).toHaveLength(3);
    expect(hits).toHaveLength(6);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging request when timeoutMs elapses", async () => {
    responder = (hit) => hang(hit, 400);
    const client = makeClient({ timeoutMs: 40, maxRetries: 0 });
    const started = performance.now();
    await expect(client.describeAccount()).rejects.toThrow();
    expect(performance.now() - started).toBeLessThan(350);
  });

  test("honours an external AbortController", async () => {
    responder = (hit) => hang(hit, 400);
    const controller = new AbortController();
    const client = makeClient({ maxRetries: 0, signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(client.describeAccount()).rejects.toThrow();
  });

  test("a pre-aborted signal sends no request", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = makeClient({ maxRetries: 0, signal: controller.signal });
    await expect(client.describeAccount()).rejects.toThrow();
    expect(hits).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns the raw text for a non-JSON 200 body", async () => {
    fallback = () => new Response("<html>gateway</html>", { status: 200 });
    const client = makeClient();
    const res = await client.describeAccount();
    expect(res as unknown).toBe("<html>gateway</html>");
    expect(hits).toHaveLength(1);
  });

  test("keeps the raw body on a non-JSON error response", async () => {
    fallback = () => new Response("{broken", { status: 400 });
    const client = makeClient();
    let caught: unknown;
    try {
      await client.describeAccount();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(WorkspacesApiError);
    const apiError = caught as WorkspacesApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toBe("{broken");
    expect(apiError.code).toBeUndefined();
  });

  test("maps an empty 204 response to an empty object", async () => {
    fallback = () => new Response(null, { status: 204 });
    const client = makeClient();
    const res = await client.createTags({ ResourceId: "ws-1", Tags: [{ Key: "a" }] });
    expect(res).toEqual({});
    expect(hits).toHaveLength(1);
  });

  test("maps an empty 200 body to an empty object", async () => {
    fallback = () => new Response("", { status: 200 });
    const client = makeClient();
    expect(await client.deleteIpGroup({ GroupId: "wsipg-1" })).toEqual({});
  });
});

describe("chaos: MCP tools under failure", () => {
  test("an MCP tool rides through a transient 503", async () => {
    responder = (_hit, index) =>
      index === 0 ? json({}, 503, { "Retry-After": "0" }) : json({ TagList: [{ Key: "k", Value: "v" }] });
    const client = makeClient({ maxRetries: 2 });
    const tool = findTool("DescribeTags");
    expect(tool).toBeDefined();
    const res = await tool?.handler({ ResourceId: "ws-1" }, client);
    expect((res as JsonObject).TagList).toEqual([{ Key: "k", Value: "v" }]);
    expect(hits).toHaveLength(2);
  });

  test("an MCP tool validates input before any request", async () => {
    const client = makeClient();
    await expect(callTool("DescribeWorkspaceSnapshots", {}, client)).rejects.toThrow();
    expect(hits).toHaveLength(0);
  });

  test("an MCP tool surfaces the API error after retries", async () => {
    fallback = () => json({ __type: "ResourceNotFoundException" }, 404);
    const client = makeClient({ maxRetries: 1 });
    await expect(
      callTool("DescribeWorkspaceSnapshots", { WorkspaceId: "ws-1" }, client)
    ).rejects.toBeInstanceOf(WorkspacesApiError);
    expect(hits).toHaveLength(1);
  });
});
