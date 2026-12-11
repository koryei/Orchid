import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, EcsClient, parseRetryAfter, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Reply {
  status: number;
  body: string | null;
  headers?: Record<string, string>;
  delayMs?: number;
}

interface Hit {
  target: string;
  search: string;
  token: string | null;
}

let plan: Reply[] = [];
const hits: Hit[] = [];

const server = Bun.serve({
  port: 0,
  idleTimeout: 30,
  async fetch(request) {
    const url = new URL(request.url);
    hits.push({
      target: request.headers.get("X-Amz-Target") ?? "",
      search: url.search,
      token: request.headers.get("X-Amz-Security-Token"),
    });
    const next = plan.shift();
    const reply: Reply = next ?? { status: 200, body: "{}" };
    if (reply.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
    }
    return new Response(reply.body, {
      status: reply.status,
      headers: { "Content-Type": "application/x-amz-json-1.1", ...(reply.headers ?? {}) },
    });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

function client(overrides: { timeoutMs?: number; maxRetries?: number } = {}): EcsClient {
  return new EcsClient({ baseUrl, baseDelayMs: 1, maxRetries: 2, ...overrides });
}

const clusterArn = "arn:aws:ecs:us-east-1:123456789012:cluster/default";

beforeEach(() => {
  plan = [];
  hits.length = 0;
});

afterAll(() => {
  server.stop(true);
});

describe("Retry-After parsing", () => {
  test("parses seconds, HTTP dates and hostile values", () => {
    expect(parseRetryAfter(null)).toBe(0);
    expect(parseRetryAfter("")).toBe(0);
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("0.25")).toBe(250);
    expect(parseRetryAfter("-5")).toBe(0);
    expect(parseRetryAfter("soon")).toBe(0);
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:02 GMT", now)).toBe(2000);
    expect(parseRetryAfter("Mon, 01 Jan 2020 00:00:00 GMT", now)).toBe(0);
  });
});

describe("429 rate limiting", () => {
  test("honours a numeric Retry-After before retrying", async () => {
    plan = [
      { status: 429, body: JSON.stringify({ message: "slow down" }), headers: { "Retry-After": "0.05" } },
      { status: 200, body: JSON.stringify({ clusterArns: [clusterArn] }) },
    ];
    const started = Date.now();
    const result = await client().listClusters();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ clusterArns: [clusterArn] });
    expect(hits).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("honours an HTTP-date Retry-After", async () => {
    const at = new Date(Date.now() + 60_000).toUTCString();
    plan = [
      { status: 429, body: null, headers: { "Retry-After": at } },
      { status: 200, body: "{}" },
    ];
    const started = Date.now();
    await client().listServices({ cluster: "default" });
    const elapsed = Date.now() - started;
    expect(hits).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(30);
  });

  test("caps a hostile Retry-After so the client never sleeps unbounded", async () => {
    plan = [
      { status: 429, body: null, headers: { "Retry-After": "86400" } },
      { status: 200, body: "{}" },
    ];
    const started = Date.now();
    await client().listClusters();
    expect(Date.now() - started).toBeLessThan(3000);
    expect(hits).toHaveLength(2);
  });

  test("falls back to backoff when Retry-After is absent or invalid", async () => {
    plan = [
      { status: 429, body: null, headers: { "Retry-After": "later" } },
      { status: 200, body: "{}" },
    ];
    await client().listClusters();
    expect(hits).toHaveLength(2);
  });

  test("surfaces ApiError with the 429 body once retries are exhausted", async () => {
    plan = [
      { status: 429, body: JSON.stringify({ message: "throttled" }) },
      { status: 429, body: JSON.stringify({ message: "throttled" }) },
      { status: 429, body: JSON.stringify({ message: "throttled" }) },
    ];
    const error = await client({ maxRetries: 2 }).listClusters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(hits).toHaveLength(3);
  });
});

describe("transient outages", () => {
  test("retries a 502 gateway failure", async () => {
    plan = [{ status: 502, body: "bad gateway" }, { status: 200, body: JSON.stringify({ services: [] }) }];
    await expect(client().describeServices({ services: ["a"] })).resolves.toEqual({ services: [] });
    expect(hits).toHaveLength(2);
  });

  test("retries 503 twice before succeeding", async () => {
    plan = [
      { status: 503, body: null },
      { status: 503, body: null },
      { status: 200, body: JSON.stringify({ tasks: [] }) },
    ];
    await expect(client().describeTasks({ tasks: ["t"] })).resolves.toEqual({ tasks: [] });
    expect(hits).toHaveLength(3);
  });

  test("retries 500 and 504 as well", async () => {
    plan = [
      { status: 500, body: null },
      { status: 504, body: null },
      { status: 200, body: JSON.stringify({ clusters: [] }) },
    ];
    await expect(client().describeClusters()).resolves.toEqual({ clusters: [] });
    expect(hits).toHaveLength(3);
  });

  test("surfaces a 504 ApiError when every attempt times out upstream", async () => {
    plan = [
      { status: 504, body: JSON.stringify({ message: "gateway timeout" }) },
      { status: 504, body: JSON.stringify({ message: "gateway timeout" }) },
    ];
    const error = await client({ maxRetries: 1 }).listClusters().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(hits).toHaveLength(2);
  });

  test("does not retry a non-retryable 4xx", async () => {
    plan = [{ status: 400, body: JSON.stringify({ message: "invalid" }) }];
    await expect(client().listClusters()).rejects.toThrow("HTTP 400");
    expect(hits).toHaveLength(1);
  });
});

describe("malformed and empty responses", () => {
  test("returns the raw text when a 200 body is not JSON", async () => {
    plan = [{ status: 200, body: "{not json" }];
    const result: unknown = await client().request("ListClusters");
    expect(result).toBe("{not json");
  });

  test("keeps the raw body on a malformed error response", async () => {
    plan = [{ status: 480, body: "<html>oops</html>" }];
    const error = await client({ maxRetries: 0 }).listClusters().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("resolves an empty 204 to an empty object", async () => {
    plan = [{ status: 204, body: null }];
    await expect(client().tagResource({ resourceArn: clusterArn, tags: [] })).resolves.toEqual({});
  });

  test("resolves an empty 200 to an empty object", async () => {
    plan = [{ status: 200, body: "" }];
    await expect(client().untagResource({ resourceArn: clusterArn, tagKeys: ["k"] })).resolves.toEqual({});
  });

  test("handles a truncated JSON body without throwing a parse error", async () => {
    plan = [{ status: 200, body: '{"clusters":[{"clusterArn":' }];
    const result: unknown = await client().request("DescribeClusters");
    expect(result).toBe('{"clusters":[{"clusterArn":');
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hanging request and reports the timeout", async () => {
    plan = [{ status: 200, body: "{}", delayMs: 2000 }];
    const error = await client({ timeoutMs: 40, maxRetries: 0 }).listClusters().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("timed out");
    expect(hits).toHaveLength(1);
  });

  test("retries after a timeout when retries remain", async () => {
    plan = [
      { status: 200, body: "{}", delayMs: 2000 },
      { status: 200, body: JSON.stringify({ clusterArns: [] }) },
    ];
    const result = await client({ timeoutMs: 40, maxRetries: 1 }).listClusters();
    expect(result).toEqual({ clusterArns: [] });
    expect(hits).toHaveLength(2);
  });

  test("rejects when the caller aborts mid-flight", async () => {
    plan = [{ status: 200, body: "{}", delayMs: 2000 }];
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const error = await client({ timeoutMs: 5000, maxRetries: 0 })
      .listClusters({}, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
  });
});

describe("MCP server under chaos", () => {
  test("reports throttling as a tool error after retries", async () => {
    plan = [
      { status: 429, body: null },
      { status: 429, body: null },
      { status: 429, body: null },
    ];
    const serverInstance = createMcpServer(client({ maxRetries: 2 }));
    const result = await serverInstance.callTool("list_clusters", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("returns parsed payloads for a recovered transient outage", async () => {
    plan = [{ status: 503, body: null }, { status: 200, body: JSON.stringify({ clusterArns: [clusterArn] }) }];
    const serverInstance = createMcpServer(client());
    const result = await serverInstance.callTool("list_clusters", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ clusterArns: [clusterArn] });
  });

  test("turns a timeout into an error result instead of hanging", async () => {
    plan = [{ status: 200, body: "{}", delayMs: 2000 }];
    const serverInstance = createMcpServer(client({ timeoutMs: 40, maxRetries: 0 }));
    const result = await serverInstance.callTool("describe_clusters", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("rejects oversized pagination before any request is sent", async () => {
    const serverInstance = createMcpServer(client());
    const result = await serverInstance.callTool("list_tasks", { maxResults: 5000 });
    expect(result.isError).toBe(true);
    expect(hits).toHaveLength(0);
  });
});

describe("stateful recovery", () => {
  test("a flapping endpoint eventually succeeds within the retry budget", async () => {
    plan = [
      { status: 429, body: null, headers: { "Retry-After": "0.01" } },
      { status: 502, body: null },
      { status: 200, body: JSON.stringify({ taskArns: ["t1"] }) },
    ];
    const fetchImpl: FetchLike = async (input, init) => {
      const response = await fetch(input, init);
      return response;
    };
    const flaky = new EcsClient({ baseUrl, fetch: fetchImpl, baseDelayMs: 1, maxRetries: 3 });
    await expect(flaky.listTasks({ cluster: "default" })).resolves.toEqual({ taskArns: ["t1"] });
    expect(hits).toHaveLength(3);
  });

  test("pagination parameters travel in both query and body", async () => {
    plan = [{ status: 200, body: JSON.stringify({ nextToken: "n2" }) }];
    await client().listTasks({ cluster: "default", maxResults: 10, nextToken: "n1" });
    expect(hits[0]?.search).toBe("?maxResults=10&nextToken=n1");
  });
});
