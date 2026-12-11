import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const ENDPOINT = "https://glue.us-east-1.amazonaws.com";

describe("SDK endpoint manifest", () => {
  test("exposes one POST operation per OpenAPI path with AWS JSON targets", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(150);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=AWSGlue.${endpoint.operationId}`);
      expect(endpoint.target).toBe(`AWSGlue.${endpoint.operationId}`);
    }
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("GetTable");
    expect(ids).toContain("StartJobRun");
    expect(ids).toContain("UpdateWorkflow");
  });
});

describe("OrchidClient", () => {
  test("call sends POST with X-Amz-Target, JSON body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Table: { Name: "tbl" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getTable(
      { DatabaseName: "db", Name: "tbl" },
      { query: { NextToken: "abc", MaxResults: 10 } }
    );
    expect(result).toEqual({ Table: { Name: "tbl" } });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("X-Amz-Target")).toBe("AWSGlue.GetTable");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ DatabaseName: "db", Name: "tbl" }));
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(ENDPOINT);
    expect(url.searchParams.get("NextToken")).toBe("abc");
    expect(url.searchParams.get("MaxResults")).toBe("10");
  });

  test("typed helpers dispatch the matching operation", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json({ call }));
    const client = createClient({ fetch });
    await client.getTables({ DatabaseName: "db" });
    await client.startJobRun({ JobName: "job" });
    await client.tagResource({ ResourceArn: "arn:aws:glue:us-east-1:1:table/db/t" });
    expect(calls.map((call) => call.headers.get("X-Amz-Target"))).toEqual([
      "AWSGlue.GetTables",
      "AWSGlue.StartJobRun",
      "AWSGlue.TagResource",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJobs({})).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJobs({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDatabase({ Name: "db" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getJobs({})).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for empty successful responses", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.deleteJob({ JobName: "job" })).resolves.toBeUndefined();
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getJobs({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection and unsupported protocols", () => {
    const client = new OrchidClient({ headers: { "X-Evil": "value\r\nX-Injected: 1" } });
    expect(() => client.buildUrl()).not.toThrow();
    expect(() => new OrchidClient({ endpoint: "ftp://example.test" }).buildUrl()).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.operation("NotARealOperation" as unknown as "GetJobs")).toThrow(
      "Unknown operation"
    );
  });

  test("header sanitization runs on every request", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getJobs({})).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(`/#X-Amz-Target=AWSGlue.${tool.operationId}`);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ body: { Name: "db" } }).success).toBe(true);
    }
  });

  test("tool names are snake_case and unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("get_table");
    expect(names).toContain("start_job_run");
    expect(names).toContain("update_workflow");
  });

  test("get_table handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Table: { Name: "tbl" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_table");
    if (!tool) {
      throw new Error("get_table tool missing");
    }
    const result = await tool.handler({ body: { DatabaseName: "db", Name: "tbl" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Table\":{\"Name\":\"tbl\"}}");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSGlue.GetTable");
  });

  test("handlers forward pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobNames: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_jobs", { body: {}, MaxResults: 5, NextToken: "tok" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("tok");
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_jobs", { bogus: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_jobs", { body: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("call dispatches arbitrary operations with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Session: { Id: "s1" } }));
    const client = new OrchidClient({ fetch });
    const body: JsonObject = { Id: "s1", Role: "arn:aws:iam::1:role/r" };
    await client.call("CreateSession", body);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSGlue.CreateSession");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });
});
