import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LogsClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const groupName = "/aws/lambda/my-function";
const streamName = "2024/01/01/[$LATEST]abc123";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    expect(SDK_ENDPOINTS).toHaveLength(51);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.path.startsWith("/#X-Amz-Target="))).toBe(true);
    const operationIds = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(operationIds.has("CreateLogGroup")).toBe(true);
    expect(operationIds.has("PutLogEvents")).toBe(true);
    expect(operationIds.has("StartQuery")).toBe(true);
    expect(operationIds.size).toBe(51);
  });
});

describe("LogsClient", () => {
  test("DescribeLogGroups posts the JSON 1.1 target header to the regional endpoint", async () => {
    const mock = mockFetch(() => json({ logGroups: [{ logGroupName: groupName }] }));
    const client = new LogsClient({ fetch: mock.fetch });
    const result = await client.describeLogGroups({ limit: 10 });
    expect(result).toEqual({ logGroups: [{ logGroupName: groupName }] });
    const call = first(mock);
    const url = new URL(call.url);
    expect(url.origin).toBe("https://logs.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(url.hash).toBe("");
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Logs_20140328.DescribeLogGroups");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ limit: 10 });
  });

  test("PutLogEvents sends the event batch for the log stream", async () => {
    const mock = mockFetch(() => json({ nextSequenceToken: "4959" }));
    const client = new LogsClient({ fetch: mock.fetch });
    const events = [{ timestamp: 1_700_000_000_000, message: "hello" }];
    const result = await client.putLogEvents({
      logGroupName: groupName,
      logStreamName: streamName,
      logEvents: events,
    });
    expect(result).toEqual({ nextSequenceToken: "4959" });
    const call = first(mock);
    expect(call.headers.get("X-Amz-Target")).toBe("Logs_20140328.PutLogEvents");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      logGroupName: groupName,
      logStreamName: streamName,
      logEvents: events,
    });
  });

  test("supports custom region, base path and per-call headers", async () => {
    const mock = mockFetch(() => json({ logGroups: [] }));
    const client = createClient({
      fetch: mock.fetch,
      region: "eu-west-1",
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.call(
      "DescribeLogGroups",
      { logGroupNamePrefix: groupName },
      { headers: { "X-Amz-Security-Token": "session-token" } }
    );
    const call = first(mock);
    expect(new URL(call.url).origin).toBe("https://logs.eu-west-1.amazonaws.com");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session-token");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ logGroupNamePrefix: groupName });
  });

  test("buildUrl keeps requests same-origin and drops the target fragment", () => {
    const client = new LogsClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/#X-Amz-Target=Logs_20140328.DescribeLogGroups", {
      nextToken: "abc",
    });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("nextToken")).toBe("abc");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const insecure = new LogsClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/")).toThrow("Unsupported protocol");
    const mock = mockFetch(() => json({}));
    const injected = new LogsClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.describeLogGroups({})).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const mock = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ logGroups: [] })
    );
    const client = new LogsClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.describeLogGroups({})).resolves.toEqual({ logGroups: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const mock = mockFetch(() => json({ message: "down" }, 503));
    const client = new LogsClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.describeLogGroups({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("maps documented 4xx errors without retrying", async () => {
    const mock = mockFetch(() => json({ message: "group not found" }, 481));
    const client = new LogsClient({ fetch: mock.fetch, maxRetries: 3 });
    const error = await client.deleteLogGroup({ logGroupName: groupName }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new LogsClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.describeLogGroups({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LogsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("DescribeLogGroups", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("every operation is reachable through the generic call entry point", async () => {
    const mock = mockFetch(() => json({} as JsonObject));
    const client = new LogsClient({ fetch: mock.fetch });
    const result = await client.call("StartQuery", {
      startTime: 1,
      endTime: 2,
      queryString: "fields @timestamp",
    });
    expect(result).toEqual({});
    expect(first(mock).headers.get("X-Amz-Target")).toBe("Logs_20140328.StartQuery");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(51);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(`/#X-Amz-Target=Logs_20140328.${tool.operationId}`);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(51);
    expect(names.has("describe_log_groups")).toBe(true);
    expect(names.has("put_log_events")).toBe(true);
  });

  test("describe_log_groups handler executes the SDK call", async () => {
    const mock = mockFetch(() => json({ logGroups: [{ logGroupName: groupName }] }));
    const tools = createMcpTools(new LogsClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "describe_log_groups");
    if (!tool) {
      throw new Error("describe_log_groups tool missing");
    }
    const result = await tool.handler({ limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      logGroups: [{ logGroupName: groupName }],
    });
    expect(mock.calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mock = mockFetch(() => json({ message: "denied" }, 480));
    const server = createMcpServer(new LogsClient({ fetch: mock.fetch }));
    const invalid = await server.callTool("create_log_group", { logGroupName: "" });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
    const failure = await server.callTool("create_log_group", { logGroupName: groupName });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("put_log_events tool rejects empty event batches", async () => {
    const mock = mockFetch(() => json({}));
    const server = createMcpServer(new LogsClient({ fetch: mock.fetch }));
    const result = await server.callTool("put_log_events", {
      logGroupName: groupName,
      logStreamName: streamName,
      logEvents: [],
    });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new LogsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(51);
  });
});
