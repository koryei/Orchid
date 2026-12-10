import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
  type Operation,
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

const OPERATION: Operation = { name: "projects/demo/locations/us/operations/1", done: true };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}/locations",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "POST /v1/{name}:pause",
      "POST /v1/{name}:register",
      "POST /v1/{name}:resume",
      "POST /v1/{parent}/annotations",
      "GET /v1/{parent}/collectors",
      "POST /v1/{parent}/collectors",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(
      SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("rapidmigrationassessment."))
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation issues GET /v1/{name} against the default host", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const result = await client.getOperation("projects/demo/locations/us/operations/1");
    expect(result).toEqual(OPERATION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://rapidmigrationassessment.googleapis.com/v1/projects/demo/locations/us/operations/1"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listCollectors forwards pagination, filters and the bearer token", async () => {
    const payload = { collectors: [{ name: "projects/demo/locations/us/collectors/c1" }], nextPageToken: "n" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, accessToken: "token-123", apiKey: "api-key" });
    const result = await client.listCollectors("projects/demo/locations/us", {
      filter: "state=STATE_ACTIVE",
      orderBy: "createTime desc",
      pageSize: 25,
      pageToken: "abc",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations/us/collectors");
    expect(url.searchParams.get("filter")).toBe("state=STATE_ACTIVE");
    expect(url.searchParams.get("orderBy")).toBe("createTime desc");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("patchCollector sends a PATCH with the collector body and update mask", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    await client.patchCollector(
      "projects/demo/locations/us/collectors/c1",
      { displayName: "Renamed", collectionDays: 7 },
      { updateMask: "displayName,collectionDays", requestId: "req-1" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Renamed", collectionDays: 7 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("displayName,collectionDays");
    expect(url.searchParams.get("requestId")).toBe("req-1");
  });

  test("createCollector posts to the parent collection with collectorId", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    await client.createCollector(
      "projects/demo/locations/us",
      { displayName: "Appliance" },
      { collectorId: "c9" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo/locations/us/collectors");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("collectorId")).toBe("c9");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Appliance" });
  });

  test("custom-action endpoints keep the colon verb suffix", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    await client.pauseCollector("projects/demo/locations/us/collectors/c1", { requestId: "r" });
    await client.resumeCollector("projects/demo/locations/us/collectors/c1", {});
    await client.registerCollector("projects/demo/locations/us/collectors/c1", {});
    await client.cancelOperation("projects/demo/locations/us/operations/1", {});
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v1/projects/demo/locations/us/collectors/c1:pause",
      "/v1/projects/demo/locations/us/collectors/c1:resume",
      "/v1/projects/demo/locations/us/collectors/c1:register",
      "/v1/projects/demo/locations/us/operations/1:cancel",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ requestId: "r" });
  });

  test("deleteOperation returns an empty object for an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteOperation("projects/demo/locations/us/operations/1");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("createAnnotation posts the annotation under the parent", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    await client.createAnnotation("projects/demo/locations/us", {
      type: "TYPE_QWIKLAB",
      labels: { a: "b" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo/locations/us/annotations");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ type: "TYPE_QWIKLAB", labels: { a: "b" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "quota exceeded" }, 429, { "Retry-After": "0" }) : json(OPERATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/demo/locations/us/operations/1")).resolves.toEqual(OPERATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("projects/demo")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCollectors("projects/demo", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("expandPath encodes segments but preserves resource hierarchy", () => {
    expect(expandPath("/v1/{name}/locations", { name: "projects/a b/locations/us" })).toBe(
      "/v1/projects/a%20b/locations/us/locations"
    );
    expect(() => expandPath("/v1/{name}", {})).toThrow("Missing path parameter: name");
  });

  test("rejects unsupported protocols and never escapes the configured origin", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "x" })
    ).toThrow("Unsupported protocol");

    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    const absolute = client.buildUrl("https://evil.test/v1/{name}", { name: "x" });
    expect(absolute.origin).toBe("https://example.test");
    expect(absolute.pathname).toBe("/api/https://evil.test/v1/x");

    expect(() => client.buildUrl("/v1/{name}", { name: "../../admin" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/../admin" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(client.buildUrl("/v1/{name}", { name: "projects/demo" }).pathname).toBe("/api/v1/projects/demo");
  });

  test("strips CRLF from header values to prevent header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Injected: 1" } });
    await expect(client.getOperation("projects/demo")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("collectors_list handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ collectors: [{ name: "c1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "collectors_list");
    if (!tool) {
      throw new Error("collectors_list tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo/locations/us", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"collectors":[{"name":"c1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("collectors_patch", { name: "projects/demo" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("operations_get", { name: "projects/demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-rapidmigrationassessment-v1-openapi");
  });
});
