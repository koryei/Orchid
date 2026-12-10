import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  XrayClient,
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

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): Mock {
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
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function first(mock: Mock): Recorded {
  const call = mock.calls[0];
  if (!call) {
    throw new Error("expected at least one recorded call");
  }
  return call;
}

const traceId = "1-58406520-a006649127e371903a2de979";
const insightId = "12345678-1234-4234-9234-123456789012";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(30);
    expect(keys.has("POST /Traces")).toBe(true);
    expect(keys.has("POST /EncryptionConfig")).toBe(true);
    expect(keys.has("POST /TraceSummaries")).toBe(true);
    expect(keys.has("POST /UpdateSamplingRule")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "POST")).toBe(true);
  });
});

describe("XrayClient", () => {
  test("BatchGetTraces posts JSON to the regional endpoint", async () => {
    const mock = mockFetch(() => json({ Traces: [{ Id: traceId }], NextToken: "n" }));
    const client = new XrayClient({ fetch: mock.fetch });
    const result = await client.batchGetTraces({ TraceIds: [traceId] });
    expect(result).toEqual({ Traces: [{ Id: traceId }], NextToken: "n" });
    const call = first(mock);
    const url = new URL(call.url);
    expect(url.origin).toBe("https://xray.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/Traces");
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ TraceIds: [traceId] });
  });

  test("honours a custom region and per-call headers", async () => {
    const mock = mockFetch(() => json({ Groups: [] }));
    const client = createClient({
      fetch: mock.fetch,
      region: "eu-west-1",
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.call("GetGroups", {}, { headers: { "X-Amz-Security-Token": "tok" } });
    const call = first(mock);
    expect(new URL(call.url).origin).toBe("https://xray.eu-west-1.amazonaws.com");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("tok");
  });

  test("GetInsightEvents sends pagination as query parameters, not body fields", async () => {
    const mock = mockFetch(() => json({ InsightEvents: [] }));
    const client = new XrayClient({ fetch: mock.fetch });
    const result = await client.getInsightEvents({
      InsightId: insightId,
      MaxResults: 5,
      NextToken: "tok",
    });
    expect(result).toEqual({ InsightEvents: [] });
    const call = first(mock);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/InsightEvents");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("tok");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ InsightId: insightId });
  });

  test("GetEncryptionConfig sends an empty JSON body", async () => {
    const mock = mockFetch(() => json({ EncryptionConfig: { Type: "NONE", Status: "ACTIVE" } }));
    const client = new XrayClient({ fetch: mock.fetch });
    const result = await client.getEncryptionConfig();
    expect(result).toEqual({ EncryptionConfig: { Type: "NONE", Status: "ACTIVE" } });
    const call = first(mock);
    expect(new URL(call.url).pathname).toBe("/EncryptionConfig");
    expect(JSON.parse(call.body ?? "{}")).toEqual({});
  });

  test("PutResourcePolicy posts the policy document", async () => {
    const mock = mockFetch(() => json({ ResourcePolicy: { PolicyName: "p" } }));
    const client = new XrayClient({ fetch: mock.fetch });
    const policy = JSON.stringify({ Version: "2012-10-17", Statement: [] });
    const result = await client.putResourcePolicy({ PolicyName: "p", PolicyDocument: policy });
    expect(result).toEqual({ ResourcePolicy: { PolicyName: "p" } });
    const call = first(mock);
    expect(new URL(call.url).pathname).toBe("/PutResourcePolicy");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ PolicyName: "p", PolicyDocument: policy });
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const mock = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Rules: [] })
    );
    const client = new XrayClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSamplingRules()).resolves.toEqual({ Rules: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const mock = mockFetch(() => json({ message: "down" }, 503));
    const client = new XrayClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSamplingRules().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("maps documented 4xx errors without retrying", async () => {
    const mock = mockFetch(() => json({ message: "invalid request" }, 480));
    const client = new XrayClient({ fetch: mock.fetch, maxRetries: 3 });
    const error = await client.getGroup({ GroupName: "g" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new XrayClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.getGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new XrayClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("GetGroups", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols, CRLF injection and path traversal", () => {
    const insecure = new XrayClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/")).toThrow("Unsupported protocol");
    const client = new XrayClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("/tags/{ResourceArn}", { ResourceArn: "a\r\nb" })).toThrow(
      "Invalid CRLF sequence in path parameter"
    );
    expect(() => client.buildUrl("/tags/{ResourceArn}", { ResourceArn: "x/../y" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.buildUrl("/tags/{ResourceArn}")).toThrow("Missing path parameter");
  });

  test("every operation is reachable through the generic invoke entry point", async () => {
    const mock = mockFetch(() => json({} as JsonObject));
    const client = new XrayClient({ fetch: mock.fetch });
    const result = await client.invoke("UpdateSamplingRule", {
      SamplingRuleUpdate: { RuleName: "r", Priority: 3 },
    });
    expect(result).toEqual({});
    const call = first(mock);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe("/UpdateSamplingRule");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      SamplingRuleUpdate: { RuleName: "r", Priority: 3 },
    });
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(30);
    expect(names.has("batch_get_traces")).toBe(true);
    expect(names.has("get_encryption_config")).toBe(true);
    expect(names.has("put_trace_segments")).toBe(true);
    expect(names.has("update_sampling_rule")).toBe(true);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
  });

  test("get_sampling_rules handler executes the SDK call", async () => {
    const mock = mockFetch(() =>
      json({ SamplingRuleRecords: [{ SamplingRule: { RuleName: "r" } }] })
    );
    const tools = createMcpTools(new XrayClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "get_sampling_rules");
    if (!tool) {
      throw new Error("get_sampling_rules tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      SamplingRuleRecords: [{ SamplingRule: { RuleName: "r" } }],
    });
    expect(mock.calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mock = mockFetch(() => json({ message: "denied" }, 480));
    const server = createMcpServer(new XrayClient({ fetch: mock.fetch }));
    const invalid = await server.callTool("create_group", { GroupName: "" });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
    const failure = await server.callTool("create_group", { GroupName: "g" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("batch_get_traces rejects an empty trace list", async () => {
    const mock = mockFetch(() => json({}));
    const server = createMcpServer(new XrayClient({ fetch: mock.fetch }));
    const result = await server.callTool("batch_get_traces", { TraceIds: [] });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("put_encryption_config requires a valid encryption type", async () => {
    const mock = mockFetch(() => json({ EncryptionConfig: { Type: "KMS" } }));
    const server = createMcpServer(new XrayClient({ fetch: mock.fetch }));
    const invalid = await server.callTool("put_encryption_config", { Type: "AES" });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
    const ok = await server.callTool("put_encryption_config", {
      Type: "KMS",
      KeyId: "alias/MyKey",
    });
    expect(ok.isError).toBeUndefined();
    expect(mock.calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new XrayClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
