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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const OPERATION: Operation = {
  name: "projects/demo/locations/global/operations/1",
  done: true,
  metadata: { progressPercent: 100 },
  response: { results: [] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v2beta1/{name}",
      "GET /v2beta1/{name}/operations",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("speech.projects.locations.operations."))).toBe(
      true
    );
  });
});

describe("expandPath", () => {
  test("expands multi-segment resource names and encodes each segment", () => {
    expect(expandPath("/v2beta1/{name}", { name: "projects/p/locations/l/operations/o" })).toBe(
      "/v2beta1/projects/p/locations/l/operations/o"
    );
    expect(expandPath("/v2beta1/{name}/operations", { name: "projects/a b" })).toBe(
      "/v2beta1/projects/a%20b/operations"
    );
  });

  test("rejects missing, empty, dot and traversal segments", () => {
    expect(() => expandPath("/v2beta1/{name}", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/v2beta1/{name}", { name: "" })).toThrow("Missing path parameter");
    expect(() => expandPath("/v2beta1/{name}", { name: "projects/../secrets" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => expandPath("/v2beta1/{name}", { name: "projects//locations" })).toThrow(
      "Invalid path parameter"
    );
  });
});

describe("OrchidClient", () => {
  test("getOperation hits /v2beta1/{name} and decodes the Operation resource", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const operation = await client.getOperation("projects/demo/locations/global/operations/1");
    expect(operation).toEqual(OPERATION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://speech.googleapis.com/v2beta1/projects/demo/locations/global/operations/1"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOperations forwards filter, pagination and shared query parameters", async () => {
    const page = { operations: [OPERATION], nextPageToken: "next-1" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    const result = await client.listOperations("projects/demo/locations/global", {
      filter: "done:true",
      pageSize: 25,
      pageToken: "cursor-0",
      prettyPrint: true,
      alt: "json",
      quotaUser: "user-1",
      xgafv: "2",
    });
    expect(result).toEqual(page);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2beta1/projects/demo/locations/global/operations");
    expect(url.searchParams.get("filter")).toBe("done:true");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor-0");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
  });

  test("per-call credentials override client credentials", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.getOperation("projects/p/locations/l/operations/o", { key: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("access_token")).toBeNull();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json(OPERATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/p/locations/l/operations/o")).resolves.toEqual(OPERATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations("projects/p").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("projects/p/locations/l/operations/o")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations("projects/p")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("projects/p", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("buildUrl rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2beta1/x")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nX-Evil: 1" },
    });
    await expect(injected.getOperation("projects/p")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v2beta1/{name}",
      "GET /v2beta1/{name}/operations",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_operation handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_operation");
    if (!tool) {
      throw new Error("get_operation tool missing");
    }
    const result = await tool.handler({ name: "projects/p/locations/l/operations/o" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(OPERATION);
  });

  test("list_operations handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_operations", { name: "", pageSize: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_operations", { name: "projects/p", pageSize: 5 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
