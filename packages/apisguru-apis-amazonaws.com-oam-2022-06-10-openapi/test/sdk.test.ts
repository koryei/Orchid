import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OamClient,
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

const sinkArn = "arn:aws:oam:us-east-1:123456789012:sink/abc-123";
const linkArn = "arn:aws:oam:us-east-1:123456789012:link/def-456";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(15);
    expect(keys.has("POST /CreateLink")).toBe(true);
    expect(keys.has("POST /PutSinkPolicy")).toBe(true);
    expect(keys.has("GET /tags/{ResourceArn}")).toBe(true);
    expect(keys.has("PUT /tags/{ResourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{ResourceArn}#tagKeys")).toBe(true);
    expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "POST")).toHaveLength(12);
  });
});

describe("OamClient", () => {
  test("CreateSink posts JSON to the regional endpoint", async () => {
    const mock = mockFetch(() => json({ Arn: sinkArn, Id: "abc-123", Name: "my-sink" }));
    const client = new OamClient({ fetch: mock.fetch });
    const result = await client.createSink({ Name: "my-sink", Tags: { env: "prod" } });
    expect(result).toEqual({ Arn: sinkArn, Id: "abc-123", Name: "my-sink" });
    const call = first(mock);
    const url = new URL(call.url);
    expect(url.origin).toBe("https://oam.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/CreateSink");
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Name: "my-sink", Tags: { env: "prod" } });
  });

  test("honours a custom region and per-call headers", async () => {
    const mock = mockFetch(() => json({ Sinks: [] }));
    const client = createClient({
      fetch: mock.fetch,
      region: "eu-west-1",
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.listSinks({ MaxResults: 5 });
    const call = first(mock);
    expect(new URL(call.url).origin).toBe("https://oam.eu-west-1.amazonaws.com");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
  });

  test("ListAttachedLinks sends pagination as query parameters", async () => {
    const mock = mockFetch(() => json({ Items: [{ LinkArn: linkArn }] }));
    const client = new OamClient({ fetch: mock.fetch });
    const result = await client.listAttachedLinks({
      SinkIdentifier: sinkArn,
      MaxResults: 25,
      NextToken: "tok",
    });
    expect(result).toEqual({ Items: [{ LinkArn: linkArn }] });
    const url = new URL(first(mock).url);
    expect(url.pathname).toBe("/ListAttachedLinks");
    expect(url.searchParams.get("MaxResults")).toBe("25");
    expect(url.searchParams.get("NextToken")).toBe("tok");
  });

  test("PutSinkPolicy posts the policy document", async () => {
    const mock = mockFetch(() => json({ SinkArn: sinkArn, SinkId: "abc-123", Policy: "{}" }));
    const client = new OamClient({ fetch: mock.fetch });
    const policy = JSON.stringify({ Version: "2012-10-17", Statement: [] });
    const result = await client.putSinkPolicy({ SinkIdentifier: sinkArn, Policy: policy });
    expect(result).toEqual({ SinkArn: sinkArn, SinkId: "abc-123", Policy: "{}" });
    const call = first(mock);
    expect(new URL(call.url).pathname).toBe("/PutSinkPolicy");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ SinkIdentifier: sinkArn, Policy: policy });
  });

  test("ListTagsForResource uses GET with the ARN as an encoded path segment", async () => {
    const mock = mockFetch(() => json({ Tags: { team: "obs" } }));
    const client = new OamClient({ fetch: mock.fetch });
    const result = await client.listTagsForResource({ ResourceArn: sinkArn });
    expect(result).toEqual({ Tags: { team: "obs" } });
    const call = first(mock);
    expect(call.method).toBe("GET");
    expect(call.body).toBeNull();
    expect(new URL(call.url).pathname).toBe(`/tags/${encodeURIComponent(sinkArn)}`);
  });

  test("TagResource sends PUT with the tag map body", async () => {
    const mock = mockFetch(() => json({}));
    const client = new OamClient({ fetch: mock.fetch });
    await client.tagResource({ ResourceArn: linkArn, Tags: { team: "obs" } });
    const call = first(mock);
    expect(call.method).toBe("PUT");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Tags: { team: "obs" } });
  });

  test("UntagResource sends DELETE with repeated tagKeys query values", async () => {
    const mock = mockFetch(() => json({}));
    const client = new OamClient({ fetch: mock.fetch });
    await client.untagResource({ ResourceArn: sinkArn, tagKeys: ["a", "b"] });
    const call = first(mock);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.hash).toBe("");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const mock = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Sinks: [] })
    );
    const client = new OamClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSinks()).resolves.toEqual({ Sinks: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const mock = mockFetch(() => json({ message: "down" }, 503));
    const client = new OamClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSinks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("maps documented 4xx errors without retrying", async () => {
    const mock = mockFetch(() => json({ message: "sink not found" }, 481));
    const client = new OamClient({ fetch: mock.fetch, maxRetries: 3 });
    const error = await client.getSink({ Identifier: sinkArn }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OamClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.listSinks()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OamClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("ListSinks", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols, CRLF injection and path traversal", () => {
    const insecure = new OamClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/")).toThrow("Unsupported protocol");
    const client = new OamClient({ baseUrl: "https://example.test" });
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
    const client = new OamClient({ fetch: mock.fetch });
    const result = await client.invoke("UpdateLink", {
      Identifier: linkArn,
      ResourceTypes: ["AWS::XRay::Trace"],
    });
    expect(result).toEqual({});
    const call = first(mock);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe("/UpdateLink");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Identifier: linkArn,
      ResourceTypes: ["AWS::XRay::Trace"],
    });
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(15);
    expect(names.has("create_sink")).toBe(true);
    expect(names.has("list_sinks")).toBe(true);
    expect(names.has("put_sink_policy")).toBe(true);
    expect(names.has("untag_resource")).toBe(true);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
  });

  test("list_sinks handler executes the SDK call", async () => {
    const mock = mockFetch(() => json({ Items: [{ Name: "my-sink" }] }));
    const tools = createMcpTools(new OamClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "list_sinks");
    if (!tool) {
      throw new Error("list_sinks tool missing");
    }
    const result = await tool.handler({ MaxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ Items: [{ Name: "my-sink" }] });
    expect(mock.calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mock = mockFetch(() => json({ message: "denied" }, 480));
    const server = createMcpServer(new OamClient({ fetch: mock.fetch }));
    const invalid = await server.callTool("create_sink", { Name: "" });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
    const failure = await server.callTool("create_sink", { Name: "my-sink" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("create_link rejects an unknown resource type", async () => {
    const mock = mockFetch(() => json({}));
    const server = createMcpServer(new OamClient({ fetch: mock.fetch }));
    const result = await server.callTool("create_link", {
      LabelTemplate: "source",
      ResourceTypes: ["AWS::S3::Bucket"],
      SinkIdentifier: sinkArn,
    });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("put_sink_policy requires a non-empty policy document", async () => {
    const mock = mockFetch(() => json({ SinkArn: sinkArn }));
    const server = createMcpServer(new OamClient({ fetch: mock.fetch }));
    const invalid = await server.callTool("put_sink_policy", { SinkIdentifier: sinkArn, Policy: "" });
    expect(invalid.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
    const ok = await server.callTool("put_sink_policy", { SinkIdentifier: sinkArn, Policy: "{}" });
    expect(ok.isError).toBeUndefined();
    expect(mock.calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OamClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
