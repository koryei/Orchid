import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_CONTROL_PLANE_URL,
  PineconeClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  QueryInput,
  UpsertInput,
  createPineconeTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  apiKey: string | null;
  contentType: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      apiKey: headers.get("Api-Key"),
      contentType: headers.get("Content-Type"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const OPTIONS = { apiKey: "test-key", baseDelayMs: 1 } as const;

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 15 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /collections")).toBe(true);
    expect(keys.has("POST /collections")).toBe(true);
    expect(keys.has("DELETE /collections/{collectionName}")).toBe(true);
    expect(keys.has("GET /collections/{collectionName}")).toBe(true);
    expect(keys.has("GET /databases")).toBe(true);
    expect(keys.has("POST /databases")).toBe(true);
    expect(keys.has("DELETE /databases/{indexName}")).toBe(true);
    expect(keys.has("GET /databases/{indexName}")).toBe(true);
    expect(keys.has("PATCH /databases/{indexName}")).toBe(true);
    expect(keys.has("POST /describe_index_stats")).toBe(true);
    expect(keys.has("POST /query")).toBe(true);
    expect(keys.has("POST /vectors/delete")).toBe(true);
    expect(keys.has("POST /vectors/fetch")).toBe(true);
    expect(keys.has("POST /vectors/update")).toBe(true);
    expect(keys.has("POST /vectors/upsert")).toBe(true);
  });

  test("MCP_TOOLS cover the same 15 operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(15);
    const keys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(10);
      expect(findTool(entry.name)?.path).toBe(entry.path);
    }
  });
});

describe("PineconeClient", () => {
  test("sends the Api-Key header to the control plane and parses collections", async () => {
    const mock = makeFetch([jsonResponse(["coll-a", "coll-b"])]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch });
    const result = await client.listCollections();

    expect(result).toEqual(["coll-a", "coll-b"]);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.apiKey).toBe("test-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(new URL(DEFAULT_CONTROL_PLANE_URL).origin);
    expect(url.pathname).toBe("/collections");
  });

  test("posts a collection definition as JSON", async () => {
    const mock = makeFetch([new Response(null, { status: 201 })]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch });
    await client.createCollection({ name: "coll-a", source: "idx-a" });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "coll-a", source: "idx-a" });
  });

  test("interpolates and encodes path parameters for describeIndex", async () => {
    const mock = makeFetch([jsonResponse({ database: { name: "idx-a", dimension: 3 }, status: { ready: true } })]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch });
    const index = await client.describeIndex("idx-a");

    expect(index.database?.name).toBe("idx-a");
    expect(index.status?.ready).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/databases/idx-a");
  });

  test("rejects path parameters containing traversal sequences", async () => {
    const mock = makeFetch([]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch });

    await expect(client.describeIndex("../../admin")).rejects.toThrow("Invalid path parameter indexName");
    expect(mock.calls.length).toBe(0);
  });

  test("routes vector operations to the data plane and serializes the body", async () => {
    const mock = makeFetch([jsonResponse({ matches: [{ id: "v1", score: 0.9 }], namespace: "ns" })]);
    const client = createClient({
      ...OPTIONS,
      fetch: mock.fetch,
      dataPlaneUrl: "https://idx-a-1234.svc.us-east1-gcp.pinecone.io",
    });
    const response = await client.query({ topK: 2, vector: [0.1, 0.2], namespace: "ns" });

    expect(response.matches?.[0]?.id).toBe("v1");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.host).toBe("idx-a-1234.svc.us-east1-gcp.pinecone.io");
    expect(url.pathname).toBe("/query");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ topK: 2, vector: [0.1, 0.2], namespace: "ns" });
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ upsertedCount: 1 }),
    ]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch });
    const result = await client.upsertVectors({ vectors: [{ id: "v1", values: [1, 2] }] });

    expect(result.upsertedCount).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ deleted: true }),
    ]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch, maxRetries: 2 });
    const result = await client.deleteVectors({ ids: ["v1"] });

    expect(result).toEqual({ deleted: true });
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "index not found" }, 404)]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch });

    const error = await client.describeIndex("missing").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch });

    await expect(client.describeIndexStats({})).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([]);
    const client = new PineconeClient({ fetch: mock.fetch });

    await expect(client.listIndexes()).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([]);
    const client = createClient({ ...OPTIONS, fetch: mock.fetch, headers: { "X-Trace": "a\r\nb" } });

    await expect(client.listCollections()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      ...OPTIONS,
      timeoutMs: 5,
      maxRetries: 0,
      fetch: hangingFetch as typeof globalThis.fetch,
    });

    await expect(client.listCollections()).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("query tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ matches: [{ id: "v9", score: 0.5 }] })]);
    const tools = createPineconeTools({ ...OPTIONS, fetch: mock.fetch });
    const queryTool = tools.find((entry) => entry.name === "query");
    expect(queryTool).toBeDefined();

    const parsed = queryTool?.inputSchema.safeParse({ topK: 3, vector: [1, 2, 3] });
    expect(parsed?.success).toBe(true);
    if (!parsed || !parsed.success || !queryTool) return;

    const result = await queryTool.handler(parsed.data);
    expect(result).toEqual({ matches: [{ id: "v9", score: 0.5 }] });
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ topK: 3, vector: [1, 2, 3] });
  });

  test("configure_index tool splits the path parameter from the body", async () => {
    const mock = makeFetch([new Response(null, { status: 201 })]);
    const tool = createPineconeTools({ ...OPTIONS, fetch: mock.fetch }).find(
      (entry) => entry.name === "configure_index"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    await tool.handler({ indexName: "idx-a", replicas: 4 });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/databases/idx-a");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ replicas: 4 });
  });

  test("query schema rejects an out-of-range topK", () => {
    const parsed = QueryInput.safeParse({ topK: 10001 });
    expect(parsed.success).toBe(false);
  });

  test("upsert schema rejects unknown properties", () => {
    const parsed = UpsertInput.safeParse({ vectors: [], unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("upsert schema accepts a sparse vector payload", () => {
    const parsed = UpsertInput.safeParse({
      namespace: "ns",
      vectors: [{ id: "v1", values: [0.5], sparseValues: { indices: [1], values: [2] } }],
    });
    expect(parsed.success).toBe(true);
  });
});
