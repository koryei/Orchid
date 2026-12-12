import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { OPERATIONS, createMcpTools } from "../src/index";

interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Record<string, string>;
  readonly body: string;
}

interface Reply {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

const requests: RecordedRequest[] = [];
const queue: Reply[] = [];
const DEFAULT_REPLY: Reply = { status: 200, body: JSON.stringify({ value: [{ name: "Developer" }] }) };
let server: ReturnType<typeof Bun.serve>;

function makeClient(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: `http://localhost:${server.port}`,
    accessToken: "test-token",
    maxRetries: 0,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = await req.text();
      requests.push({
        method: req.method,
        path: url.pathname,
        search: url.search,
        headers: Object.fromEntries(req.headers),
        body,
      });
      const reply = queue.shift() ?? DEFAULT_REPLY;
      if (reply.delayMs !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
      }
      return new Response(reply.body ?? "", {
        status: reply.status ?? 200,
        headers: { "content-type": "application/json", ...(reply.headers ?? {}) },
      });
    },
  });
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  requests.length = 0;
  queue.length = 0;
});

describe("OrchidClient", () => {
  test("lists SKUs with the subscription path, api-version query and bearer token", async () => {
    const client = makeClient();
    const result = await client.apiManagementSkusList({ path: { subscriptionId: "sub-123" } });

    expect(result.status).toBe(200);
    expect(result.ok).toBe(true);
    expect(result.body).toEqual({ value: [{ name: "Developer" }] });

    const sent = requests[0];
    expect(sent?.method).toBe("GET");
    expect(sent?.path).toBe("/subscriptions/sub-123/providers/Microsoft.ApiManagement/skus");
    expect(sent?.search).toBe("?api-version=2023-09-01-preview");
    expect(sent?.headers["authorization"]).toBe("Bearer test-token");
    expect(sent?.headers["accept"]).toBe("application/json");
  });

  test("honours an explicit api-version override", async () => {
    const client = makeClient();
    await client.invoke("ApiManagementSkus_List", {
      path: { subscriptionId: "sub-9" },
      query: { "api-version": "2024-06-01-preview" },
    });
    expect(requests[0]?.search).toBe("?api-version=2024-06-01-preview");
  });

  test("rejects a call that omits the required subscriptionId path parameter", async () => {
    const client = makeClient();
    await expect(client.apiManagementSkusList()).rejects.toThrow("Missing required path parameter: subscriptionId");
    expect(requests.length).toBe(0);
  });

  test("surfaces non-2xx responses as ApiError with status and parsed body", async () => {
    queue.push({ status: 404, body: JSON.stringify({ error: { code: "NotFound" } }) });
    const client = makeClient();
    const error = await client
      .apiManagementSkusList({ path: { subscriptionId: "sub-1" } })
      .then(() => null)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ error: { code: "NotFound" } });
    expect(apiError.message).toContain("HTTP 404");
  });

  test("retries a 429 response and then succeeds", async () => {
    queue.push({ status: 429, body: "{}", headers: { "retry-after": "0" } });
    const client = makeClient({ maxRetries: 2 });
    const result = await client.apiManagementSkusList({ path: { subscriptionId: "sub-2" } });

    expect(result.ok).toBe(true);
    expect(requests.length).toBe(2);
  });

  test("aborts a slow request when the per-attempt timeout elapses", async () => {
    queue.push({ status: 200, body: "{}", delayMs: 300 });
    const client = makeClient({ timeoutMs: 40 });
    await expect(client.apiManagementSkusList({ path: { subscriptionId: "sub-3" } })).rejects.toThrow();
  });

  test("rejects a malformed JSON body on a successful response", async () => {
    queue.push({ status: 200, body: "{not json" });
    const client = makeClient();
    await expect(client.apiManagementSkusList({ path: { subscriptionId: "sub-4" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("normalises response header names to lower case", async () => {
    queue.push({ status: 200, body: "{}", headers: { "X-Request-Id": "req-1" } });
    const client = makeClient();
    const result = await client.apiManagementSkusList({ path: { subscriptionId: "sub-5" } });
    expect(result.headers["x-request-id"]).toBe("req-1");
  });

  test("blocks path traversal and absolute path parameters", () => {
    const client = makeClient();
    expect(() => client.buildUrl("/x/{id}", { id: "../escape" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x/{id}", { id: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x/{id}", {})).toThrow("Missing required path parameter: id");
    expect(client.buildUrl("/x/{id}", { id: "ok value" }).pathname).toBe("/x/ok%20value");
  });

  test("createClient returns a working client instance", () => {
    const client = createClient({ baseUrl: "https://example.test" });
    expect(client).toBeInstanceOf(OrchidClient);
    expect(client.baseUrl).toBe("https://example.test");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.length).toBe(OPERATIONS.length);
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    const tool = MCP_TOOLS[0];
    expect(tool?.name).toBe("api_management_skus_list");
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1", extra: 1 }).success).toBe(false);
  });

  test("handler calls the SDK and returns the JSON body as text content", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("api_management_skus_list", { subscriptionId: "sub-7" });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "Developer" }] }));
    expect(requests[0]?.path).toBe("/subscriptions/sub-7/providers/Microsoft.ApiManagement/skus");
  });

  test("handler reports validation failures without hitting the network", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("api_management_skus_list", { subscriptionId: "" });

    expect(result.isError).toBe(true);
    expect(requests.length).toBe(0);
  });

  test("handler converts HTTP failures into isError results with the status prefix", async () => {
    queue.push({ status: 500, body: JSON.stringify({ error: { code: "Internal" } }) });
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("api_management_skus_list", { subscriptionId: "sub-8" });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500: ")).toBe(true);
  });

  test("unknown tool names are reported as errors", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("createMcpTools binds every tool to the supplied client", () => {
    const client = makeClient();
    const tools = createMcpTools(client);
    expect(tools.length).toBe(OPERATIONS.length);
    for (const tool of tools) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("OrchidClient edge cases", () => {
  test("merges constructor headers and resolves an async access token per request", async () => {
    let calls = 0;
    const client = makeClient({
      headers: { "x-client-name": "orchid" },
      accessToken: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await client.apiManagementSkusList({ path: { subscriptionId: "sub-a" } });
    await client.apiManagementSkusList({ path: { subscriptionId: "sub-a" } });

    expect(requests[0]?.headers["x-client-name"]).toBe("orchid");
    expect(requests[0]?.headers["authorization"]).toBe("Bearer token-1");
    expect(requests[1]?.headers["authorization"]).toBe("Bearer token-2");
  });

  test("returns undefined body for an empty 204 response", async () => {
    queue.push({ status: 204, body: "" });
    const client = makeClient();
    const result = await client.apiManagementSkusList({ path: { subscriptionId: "sub-b" } });
    expect(result.status).toBe(204);
    expect(result.body).toBeUndefined();
  });

  test("keeps a non-JSON error body as text", async () => {
    queue.push({ status: 400, body: "bad request" });
    const client = makeClient();
    const error = await client
      .apiManagementSkusList({ path: { subscriptionId: "sub-c" } })
      .then(() => null)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).body).toBe("bad request");
  });

  test("does not retry a non-retryable 400 response", async () => {
    queue.push({ status: 400, body: "{}" });
    const client = makeClient({ maxRetries: 3 });
    await expect(client.apiManagementSkusList({ path: { subscriptionId: "sub-d" } })).rejects.toThrow("HTTP 400");
    expect(requests.length).toBe(1);
  });

  test("rejects a base URL with a non-HTTP protocol", () => {
    const client = createClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("honours a caller-supplied abort signal", async () => {
    queue.push({ status: 200, body: "{}", delayMs: 300 });
    const controller = new AbortController();
    const client = makeClient({ timeoutMs: 5_000 });
    const pending = client.apiManagementSkusList({ path: { subscriptionId: "sub-e" }, signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });

  test("rejects an unknown operationId", async () => {
    const client = makeClient();
    await expect(client.invoke("Nope_Missing")).rejects.toThrow("Unknown operation: Nope_Missing");
  });

  test("static operation lookup finds the SKUs operation", () => {
    const spec = OrchidClient.operation("ApiManagementSkus_List");
    expect(spec?.method).toBe("GET");
    expect(spec?.path).toBe("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus");
    expect(OrchidClient.operation("missing")).toBeUndefined();
  });
});

describe("MCP edge cases", () => {
  test("api-version is an optional string on the tool schema and is forwarded when given", async () => {
    const tool = MCP_TOOLS[0];
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1", "api-version": "2024-01-01" }).success).toBe(true);

    const mcp = createMcpServer(makeClient());
    await mcp.callTool("api_management_skus_list", { subscriptionId: "sub-6", "api-version": "2024-01-01" });
    expect(requests[0]?.search).toBe("?api-version=2024-01-01");
  });

  test("listTools reports the same catalogue as MCP_TOOLS", () => {
    const mcp = createMcpServer(makeClient());
    const listed = mcp.listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    expect(listed[0]?.name).toBe(MCP_TOOLS[0]?.name);
    expect(mcp.version).toBe("0.0.1");
  });

  test("a network failure becomes an isError result without a status prefix", async () => {
    const mcp = createMcpServer(makeClient({ baseUrl: "http://127.0.0.1:1", maxRetries: 0 }));
    const result = await mcp.callTool("api_management_skus_list", { subscriptionId: "sub-f" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });
});
