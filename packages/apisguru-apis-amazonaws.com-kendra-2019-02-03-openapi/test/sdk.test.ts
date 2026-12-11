import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KendraClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  type FetchLike,
  type KendraResult,
} from "../src/client";
import {
  CATALOGUE_IS_COMPLETE,
  MCP_OPERATION_IDS,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "../src/mcp";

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

const indexId = "f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b";
const indexArn = `arn:aws:kendra:us-east-1:123456789012:index/${indexId}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once with POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(66);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(
      SDK_ENDPOINTS.every(
        (entry) => entry.path === `/#X-Amz-Target=${TARGET_PREFIX}.${entry.operationId}`
      )
    ).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(66);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AssociateEntitiesToExperience");
    expect(SDK_ENDPOINTS[65]?.operationId).toBe("UpdateThesaurus");
  });
});

describe("KendraClient", () => {
  test("createIndex posts the body with the X-Amz-Target header", async () => {
    const payload = { Id: indexId };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KendraClient({ fetch });
    const result = await client.createIndex({
      Name: "docs-index",
      RoleArn: indexArn,
      Edition: "DEVELOPER_EDITION",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://kendra.us-east-1.amazonaws.com");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraFrontendService.CreateIndex"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Name: "docs-index",
      RoleArn: indexArn,
      Edition: "DEVELOPER_EDITION",
    });
  });

  test("describeIndex targets the right operation and honours the region", async () => {
    const payload = { Id: indexId, Name: "docs-index", Status: "ACTIVE" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.describeIndex({ Id: indexId });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://kendra.eu-west-1.amazonaws.com");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraFrontendService.DescribeIndex"
    );
  });

  test("listIndices mirrors MaxResults and NextToken into the query string", async () => {
    const payload = { IndexConfigurationSummaryItems: [{ Id: indexId }], NextToken: "next-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KendraClient({ fetch });
    const result = await client.listIndices({ MaxResults: 10, NextToken: "token-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.searchParams.get("NextToken")).toBe("token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ MaxResults: 10, NextToken: "token-1" });
  });

  test("query returns the search result payload", async () => {
    const payload = {
      QueryId: "q-1",
      TotalNumberOfResults: 2,
      ResultItems: [{ DocumentId: "doc-1", DocumentTitle: { Text: "Orchid" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KendraClient({ fetch });
    const result = await client.query({ IndexId: indexId, QueryText: "semantic search" });
    expect(result).toEqual(payload);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSKendraFrontendService.Query");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      IndexId: indexId,
      QueryText: "semantic search",
    });
  });

  test("tagResource and untagResource round-trip tags", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KendraClient({ fetch });
    await client.tagResource({ ResourceARN: indexArn, Tags: [{ Key: "team", Value: "search" }] });
    await client.untagResource({ ResourceARN: indexArn, TagKeys: ["team"] });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraFrontendService.TagResource"
    );
    expect(calls[1]?.headers.get("X-Amz-Target")).toBe(
      "AWSKendraFrontendService.UntagResource"
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      ResourceARN: indexArn,
      TagKeys: ["team"],
    });
  });

  test("deleteIndex returns undefined for an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new KendraClient({ fetch });
    const result: KendraResult = await client.deleteIndex({ Id: indexId });
    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("invoke rejects unknown operations and invalid pagination limits", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KendraClient({ fetch });
    await expect(client.invoke("NotAnOperation")).rejects.toThrow("Unknown operation");
    await expect(client.listIndices({ MaxResults: 5000 })).rejects.toThrow("MaxResults");
    await expect(client.listIndices({ MaxResults: 1.5 })).rejects.toThrow("MaxResults");
    expect(calls).toHaveLength(0);
  });

  test("merges constructor, per-call and dynamic auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [] }));
    const client = new KendraClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
      getAuthHeader: () => "AWS4-HMAC-SHA256 Credential=test",
    });
    await client.listTagsForResource(
      { ResourceARN: indexArn },
      { headers: { "X-Amz-Security-Token": "session-token" } }
    );
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=test");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new KendraClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl(
      "/#X-Amz-Target=AWSKendraFrontendService.Query",
      {},
      { MaxResults: 5 }
    );
    expect(url.origin).toBe("https://example.test");
    expect(url.hash).toBe("#X-Amz-Target=AWSKendraFrontendService.Query");
    expect(url.searchParams.get("MaxResults")).toBe("5");
  });

  test("rejects unsupported protocols, missing and unsafe path parameters", () => {
    const client = new KendraClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    const httpsClient = new KendraClient({ baseUrl: "https://example.test" });
    expect(() => httpsClient.buildUrl("/indexes/{id}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildUrl("/indexes/{id}", { id: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.buildUrl("/indexes/{id}", { id: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ Tags: [] }));
    const client = new KendraClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listTagsForResource({ ResourceARN: indexArn })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Id: indexId })
    );
    const client = new KendraClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.describeIndex({ Id: indexId })).resolves.toEqual({ Id: indexId });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "down" }, 503)
    );
    const client = new KendraClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listIndices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ThrottlingException");
      expect(error.body).toEqual({ __type: "ThrottlingException", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 481)
    );
    const client = new KendraClient({ fetch, maxRetries: 3 });
    const error = await client.describeIndex({ Id: indexId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
      expect(error.message).toContain("ResourceNotFoundException");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KendraClient({ fetch, maxRetries: 0 });
    await expect(client.listIndices()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new KendraClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listIndices({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(CATALOGUE_IS_COMPLETE).toBe(true);
    expect(MCP_OPERATION_IDS).toEqual([...OPERATION_IDS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("query handler executes the SDK call", async () => {
    const payload = { QueryId: "q-1", TotalNumberOfResults: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new KendraClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query");
    if (!tool) {
      throw new Error("query tool missing");
    }
    const result = await tool.handler({ IndexId: indexId, QueryText: "orchid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSKendraFrontendService.Query");
  });

  test("list_indices handler forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ IndexConfigurationSummaryItems: [] }));
    const tools = createMcpTools(new KendraClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_indices");
    if (!tool) {
      throw new Error("list_indices tool missing");
    }
    const result = await tool.handler({ MaxResults: 5, NextToken: "abc" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("abc");
  });

  test("delete_index handler reports success text", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new KendraClient({ fetch }));
    const removed = await server.callTool("delete_index", { Id: indexId });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("ok");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ __type: "AccessDeniedException" }, 480));
    const server = createMcpServer(new KendraClient({ fetch }));
    const invalid = await server.callTool("describe_index", {});
    expect(invalid.isError).toBe(true);
    const unknownField = await server.callTool("list_tags_for_resource", {
      ResourceARN: indexArn,
      extra: true,
    });
    expect(unknownField.isError).toBe(true);
    const failure = await server.callTool("list_tags_for_resource", { ResourceARN: indexArn });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new KendraClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(66);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-kendra-2019-02-03-openapi");
    expect(server.version).toBe("2019-02-03");
  });
});
