import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const NAME = "projects/demo/locations/us-central1/operations/op-1";
const PARENT = "projects/demo/locations/us-central1";

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain("GET /v1beta1/{name}/locations");
    expect(keys).toContain("POST /v1beta1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation expands the path template and sends the field mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NAME, done: true }));
    const client = new OrchidClient({ fetch });
    const operation = await client.getOperation(NAME, "name,done");
    expect(operation).toEqual({ name: NAME, done: true });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://automl.googleapis.com");
    expect(url.pathname).toBe(`/v1beta1/${NAME}`);
    expect(url.searchParams.get("fieldMask")).toBe("name,done");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDatasets forwards pagination and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasets: [{ name: "d1" }], nextPageToken: "t2" }));
    const client = createClient({ fetch, apiKey: "api-key" });
    const page = await client.listDatasets(PARENT, { pageSize: 5, pageToken: "t1", filter: "translation_dataset_metadata:*" });
    expect(page.datasets).toEqual([{ name: "d1" }]);
    expect(page.nextPageToken).toBe("t2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/datasets`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("filter")).toBe("translation_dataset_metadata:*");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("predict sends a JSON body and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ payload: [{ displayName: "cat" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.predict(`${PARENT}/models/m1`, { payload: { textSnippet: { content: "hi" } } });
    expect(result.payload).toEqual([{ displayName: "cat" }]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ payload: { textSnippet: { content: "hi" } } });
  });

  test("createDataset posts the dataset payload to the parent collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${PARENT}/datasets/d1`, displayName: "demo" }));
    const client = new OrchidClient({ fetch });
    const dataset = await client.createDataset(PARENT, { displayName: "demo" });
    expect(dataset.displayName).toBe("demo");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${PARENT}/datasets`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ name: NAME })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation(NAME)).resolves.toEqual({ name: NAME });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listModels(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getIamPolicy(`${PARENT}/models/m1`)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("returns an empty object for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteOperation(NAME)).resolves.toEqual({});
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listModels(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.call("GET", "/v1beta1/{name}", { name: "../../etc/passwd" })).toThrow("Path traversal");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listModels(PARENT)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_models handler executes the SDK call and encodes query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ model: [{ name: "m1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_models");
    if (!tool) {
      throw new Error("list_models tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ model: [{ name: "m1" }] }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/models`);
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("predict handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 400 } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("predict", { name: NAME, body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("predict", { name: NAME, body: { payload: { textSnippet: {} } } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
  });
});
