import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FitnessClient,
  SDK_ENDPOINTS,
  createClient,
  type AggregateBucket,
  type DataSource,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("POST /{userId}/dataset:aggregate");
    expect(keys).toContain("PATCH /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("fitness.users."))).toBe(true);
  });
});

describe("FitnessClient", () => {
  test("listDataSources hits the user path with repeated data type params", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataSource: [{ dataStreamId: "raw:com.google.step_count" }] }));
    const client = new FitnessClient({ fetch });
    const result = await client.listDataSources("me", { dataTypeName: ["com.google.step_count.delta"] });
    expect(result.dataSource?.[0]?.dataStreamId).toBe("raw:com.google.step_count");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://fitness.googleapis.com");
    expect(url.pathname).toBe("/fitness/v1/users/me/dataSources");
    expect(url.searchParams.getAll("dataTypeName")).toEqual(["com.google.step_count.delta"]);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createDataSource sends the JSON body and the API key", async () => {
    const created: DataSource = { dataStreamId: "raw:com.google.step_count:1", type: "raw" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.createDataSource("me", { dataStreamName: "steps", type: "raw" });
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ dataStreamName: "steps", type: "raw" });
  });

  test("getDataSource encodes path identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataStreamId: "a/b" }));
    const client = new FitnessClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getDataSource("me", "a/b");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/me/dataSources/a%2Fb");
  });

  test("deleteDataSource issues DELETE and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataStreamId: "raw:1" }));
    const client = new FitnessClient({ fetch });
    const result = await client.deleteDataSource("me", "raw:1");
    expect(result.dataStreamId).toBe("raw:1");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("updateDataSource issues PUT with a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataStreamId: "raw:1", type: "derived" }));
    const client = new FitnessClient({ fetch });
    const result = await client.updateDataSource("me", "raw:1", { type: "derived" });
    expect(result.type).toBe("derived");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ type: "derived" });
  });

  test("listDataPointChanges forwards limit and page token", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataSourceId: "raw:1", insertedDataPoint: [] }));
    const client = new FitnessClient({ fetch });
    const result = await client.listDataPointChanges("me", "raw:1", { limit: 5, pageToken: "tok" });
    expect(result.dataSourceId).toBe("raw:1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/fitness/v1/users/me/dataSources/raw:1/dataPointChanges");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("getDataset and patchDataset target the dataset path", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataSourceId: "raw:1", minStartTimeNs: "1", maxEndTimeNs: "2" }));
    const client = new FitnessClient({ fetch });
    await client.getDataset("me", "raw:1", "1-2", { limit: 10 });
    await client.patchDataset("me", "raw:1", "1-2", { point: [{ startTimeNanos: "1" }] });
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/fitness/v1/users/me/dataSources/raw:1/datasets/1-2");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("10");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ point: [{ startTimeNanos: "1" }] });
  });

  test("deleteDataset resolves to undefined for an empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new FitnessClient({ fetch });
    await expect(client.deleteDataset("me", "raw:1", "1-2")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("aggregateDataset posts the aggregation request", async () => {
    const buckets: AggregateBucket[] = [{ startTimeMillis: "1", type: "time" }];
    const { fetch, calls } = mockFetch(() => json({ bucket: buckets }));
    const client = new FitnessClient({ fetch });
    const result = await client.aggregateDataset("me", {
      aggregateBy: [{ dataTypeName: "com.google.step_count.delta" }],
      bucketByTime: { durationMillis: "86400000" },
      startTimeMillis: "1",
      endTimeMillis: "2",
    });
    expect(result.bucket).toEqual(buckets);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/fitness/v1/users/me/dataset:aggregate");
  });

  test("listSessions repeats activity type params and updateSession puts the session", async () => {
    const { fetch, calls } = mockFetch(() => json({ session: [{ id: "s1" }] }));
    const client = new FitnessClient({ fetch });
    await client.listSessions("me", { activityType: [7, 8], startTime: "2024-01-01T00:00:00Z" });
    await client.updateSession("me", "s1", { id: "s1", name: "run" });
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.searchParams.getAll("activityType")).toEqual(["7", "8"]);
    expect(listUrl.searchParams.get("startTime")).toBe("2024-01-01T00:00:00Z");
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ id: "s1", name: "run" });
  });

  test("deleteSession issues DELETE on the session path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new FitnessClient({ fetch });
    await client.deleteSession("me", "s1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/fitness/v1/users/me/sessions/s1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ session: [] })
    );
    const client = new FitnessClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSessions("me")).resolves.toEqual({ session: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new FitnessClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSessions("me").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new FitnessClient({ fetch, maxRetries: 3 });
    await expect(client.listDataSources("me")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FitnessClient({ fetch, maxRetries: 0 });
    await expect(client.listSessions("me")).rejects.toThrow("Malformed JSON response");
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ session: [] }));
    const client = new FitnessClient({ fetch, accessToken: "secret-token" });
    await client.listSessions("me");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    const hostile = new FitnessClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(hostile.listSessions("me")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects cross-origin base URLs and path traversal", () => {
    const client = new FitnessClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sessions")).toThrow("Unsupported protocol");
    const traversal = new FitnessClient({ baseUrl: "https://example.test/api" });
    expect(() => traversal.buildUrl("/../../etc/passwd")).toThrow("path traversal blocked");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FitnessClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSessions("me", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_data_sources handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ dataSource: [{ dataStreamId: "raw:1" }] }));
    const tools = createMcpTools(new FitnessClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_data_sources");
    if (!tool) {
      throw new Error("list_data_sources tool missing");
    }
    const result = await tool.handler({ userId: "me" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"dataSource\":[{\"dataStreamId\":\"raw:1\"}]}");
  });

  test("patch_dataset handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad request" }, 400));
    const server = createMcpServer(new FitnessClient({ fetch }));
    const invalid = await server.callTool("patch_dataset", { userId: "me" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("patch_dataset", {
      userId: "me",
      dataSourceId: "raw:1",
      datasetId: "1-2",
      dataset: { point: [] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("aggregate_dataset handler forwards the aggregation request", async () => {
    const { fetch, calls } = mockFetch(() => json({ bucket: [] }));
    const server = createMcpServer(new FitnessClient({ fetch }));
    const result = await server.callTool("aggregate_dataset", {
      userId: "me",
      aggregateRequest: {
        aggregateBy: [{ dataTypeName: "com.google.step_count.delta" }],
        bucketByTime: { durationMillis: "1000" },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"bucket\":[]}");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      aggregateBy: [{ dataTypeName: "com.google.step_count.delta" }],
      bucketByTime: { durationMillis: "1000" },
    });
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new FitnessClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
