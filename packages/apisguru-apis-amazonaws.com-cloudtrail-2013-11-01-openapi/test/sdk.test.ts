import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudTrailClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface Mock {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): Mock {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

function first(mock: Mock): Recorded {
  const call = mock.calls[0];
  if (!call) {
    throw new Error("expected at least one recorded call");
  }
  return call;
}

const trailName = "my-trail";
const trailArn = "arn:aws:cloudtrail:us-east-1:123456789012:trail/my-trail";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    expect(SDK_ENDPOINTS).toHaveLength(46);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.path.startsWith("/#X-Amz-Target="))).toBe(true);
    const operationIds = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(operationIds.has("AddTags")).toBe(true);
    expect(operationIds.has("LookupEvents")).toBe(true);
    expect(operationIds.has("UpdateTrail")).toBe(true);
  });
});

describe("CloudTrailClient", () => {
  test("GetTrail posts the JSON 1.1 target header to the regional endpoint", async () => {
    const mock = mockFetch(() => json({ Trail: { Name: trailName } }));
    const client = new CloudTrailClient({ fetch: mock.fetch });
    const result = await client.getTrail({ Name: trailName });
    expect(result).toEqual({ Trail: { Name: trailName } });
    const call = first(mock);
    const url = new URL(call.url);
    expect(url.origin).toBe("https://cloudtrail.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(url.hash).toBe("");
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetTrail"
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Name: trailName });
  });

  test("supports custom region, base path and per-call headers", async () => {
    const mock = mockFetch(() => json({ trailList: [] }));
    const client = createClient({
      fetch: mock.fetch,
      region: "eu-west-1",
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.call(
      "DescribeTrails",
      { trailNameList: [trailArn], includeShadowTrails: false },
      { headers: { "X-Amz-Security-Token": "session-token" } }
    );
    const call = first(mock);
    expect(new URL(call.url).origin).toBe("https://cloudtrail.eu-west-1.amazonaws.com");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session-token");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      trailNameList: [trailArn],
      includeShadowTrails: false,
    });
  });

  test("buildUrl keeps requests same-origin and drops the target fragment", () => {
    const client = new CloudTrailClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl(
      "/#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.ListTrails",
      { NextToken: "abc" }
    );
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("NextToken")).toBe("abc");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const insecure = new CloudTrailClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/")).toThrow("Unsupported protocol");
    const mock = mockFetch(() => json({}));
    const injected = new CloudTrailClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listTrails({})).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const mock = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Trails: [] })
    );
    const client = new CloudTrailClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTrails({})).resolves.toEqual({ Trails: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const mock = mockFetch(() => json({ message: "down" }, 503));
    const client = new CloudTrailClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTrails({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("maps documented 4xx errors without retrying", async () => {
    const mock = mockFetch(() => json({ message: "trail not found" }, 481));
    const client = new CloudTrailClient({ fetch: mock.fetch, maxRetries: 3 });
    const error = await client.getTrail({ Name: trailName }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudTrailClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.listTrails({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudTrailClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("ListTrails", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("every operation is reachable through the generic call entry point", async () => {
    const mock = mockFetch(() => json({} as JsonObject));
    const client = new CloudTrailClient({ fetch: mock.fetch });
    const result = await client.call("LookupEvents", { MaxResults: 1 });
    expect(result).toEqual({});
    expect(first(mock).headers.get("X-Amz-Target")).toBe(
      "com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.LookupEvents"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(46);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(
        `/#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.${tool.operationId}`
      );
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(46);
    expect(names.has("get_trail")).toBe(true);
    expect(names.has("start_event_data_store_ingestion")).toBe(true);
  });

  test("get_trail handler executes the SDK call", async () => {
    const mock = mockFetch(() => json({ Trail: { Name: trailName, TrailARN: trailArn } }));
    const tools = createMcpTools(new CloudTrailClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "get_trail");
    if (!tool) {
      throw new Error("get_trail tool missing");
    }
    const result = await tool.handler({ Name: trailName });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      Trail: { Name: trailName, TrailARN: trailArn },
    });
    expect(mock.calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mock = mockFetch(() => json({ message: "denied" }, 480));
    const server = createMcpServer(new CloudTrailClient({ fetch: mock.fetch }));
    const invalid = await server.callTool("start_logging", { Name: "ab" });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
    const failure = await server.callTool("start_logging", { Name: trailName });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new CloudTrailClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(46);
  });
});
