import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  TOOL_INPUT_SCHEMA,
  createMcpServer,
  createMcpTools,
} from "../src/index";
import type { FetchLike } from "../src/index";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status: number;
  readonly body: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(reply: MockResponse): { calls: RecordedCall[]; fetch: FetchLike } {
  const calls: RecordedCall[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(reply.body, { status: reply.status, headers: reply.headers });
  };
  return { calls, fetch };
}

function okClient(reply: MockResponse = { status: 200, body: '{"ok":true}' }): {
  client: OrchidClient;
  calls: RecordedCall[];
} {
  const mock = mockFetch(reply);
  const client = new OrchidClient({
    baseUrl: "https://integration.visma.net/API",
    accessToken: "test-token",
    fetch: mock.fetch,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS", () => {
  it("exposes a non-empty, unique, well-formed operation manifest", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const operationIds = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(operationIds.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"]).toContain(endpoint.method);
    }
  });

  it("includes the versioned and unversioned controller roots", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /controller/api/v1/currency")).toBe(true);
    expect(keys.has("GET /controller/api/v2/currencyrate")).toBe(true);
    expect(keys.has("POST /controller/api/v1/account")).toBe(true);
    expect(keys.has("DELETE /controller/api/v1/attribute/{attributeId}")).toBe(true);
  });
});

describe("OrchidClient", () => {
  it("performs a GET with query parameters and auth headers", async () => {
    const { client, calls } = okClient({ status: 200, body: '[{"id":"EUR"}]' });
    const result = await client.call<{ id: string }[]>("Currency_GetAll", {
      query: { pageSize: 10, active: true, empty: undefined },
    });
    expect(result).toEqual([{ id: "EUR" }]);
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call).toBeDefined();
    if (!call) return;
    expect(call.method).toBe("GET");
    expect(call.url).toBe("https://integration.visma.net/API/controller/api/v1/currency?pageSize=10&active=true");
    expect(call.headers.get("Authorization")).toBe("Bearer test-token");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  it("substitutes and encodes path parameters", async () => {
    const { client, calls } = okClient();
    await client.call("Account_GetByaccountCd", { pathParams: { accountCd: "1000 / A" } });
    const call = calls[0];
    expect(call).toBeDefined();
    if (!call) return;
    expect(call.url).toBe("https://integration.visma.net/API/controller/api/v1/account/1000%20%2F%20A");
  });

  it("throws when a required path parameter is missing", async () => {
    const { client } = okClient();
    await expect(client.call("Account_GetByaccountCd")).rejects.toThrow("Missing path parameter: accountCd");
  });

  it("serializes array query values as repeated keys", () => {
    const { client } = okClient();
    const url = client.buildUrl("/controller/api/v1/account", { ids: ["1", "2"] });
    expect(url.search).toBe("?ids=1&ids=2");
  });

  it("sends a JSON body for POST operations", async () => {
    const { client, calls } = okClient({ status: 201, body: "" });
    const result = await client.call("Account_Post", { body: { accountCd: "1000" } });
    expect(result).toBeUndefined();
    const call = calls[0];
    expect(call).toBeDefined();
    if (!call) return;
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.body).toBe('{"accountCd":"1000"}');
  });

  it("raises ApiError with status and parsed body on failure", async () => {
    const { client } = okClient({ status: 400, body: '{"message":"bad request"}' });
    const error = await client.call("Currency_GetAll").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) return;
    expect(error.status).toBe(400);
    expect(error.body).toEqual({ message: "bad request" });
  });

  it("blocks header values containing CRLF", async () => {
    const { client } = okClient();
    await expect(
      client.request("GET", "/controller/api/v1/currency", { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toThrow("CRLF injection blocked");
  });

  it("blocks requests whose path escapes the API root", () => {
    const { client } = okClient();
    expect(() => client.buildUrl("/../../evil")).toThrow("request blocked");
  });

  it("rejects unknown operation ids", async () => {
    const { client } = okClient();
    await expect(client.call("Does_Not_Exist")).rejects.toThrow("Unknown operation: Does_Not_Exist");
  });
});

describe("MCP server", () => {
  it("exposes one tool per SDK endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    const names = new Set<string>();
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(names.has(tool.name)).toBe(false);
      names.add(tool.name);
    }
  });

  it("executes the bound SDK operation and returns text content", async () => {
    const { client } = okClient({ status: 200, body: '{"id":"EUR"}' });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "Currency_GetAll");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({ query: { pageSize: 5 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"EUR"}');
  });

  it("returns an error result when the HTTP call fails", async () => {
    const { client } = okClient({ status: 500, body: '{"message":"boom"}' });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "Currency_GetAll");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  it("rejects input that violates the strict schema", async () => {
    const { client } = okClient();
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "Currency_GetAll");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({ unexpected: true });
    expect(result.isError).toBe(true);
    expect(TOOL_INPUT_SCHEMA.safeParse({ unexpected: true }).success).toBe(false);
    expect(TOOL_INPUT_SCHEMA.safeParse({ query: { pageSize: 1 } }).success).toBe(true);
  });

  it("routes callTool by name and reports unknown tools", async () => {
    const { client } = okClient({ status: 200, body: "[]" });
    const server = createMcpServer(client);
    const first = server.tools[0];
    expect(first).toBeDefined();
    if (!first) return;
    const routed = await server.callTool(first.name, {});
    expect(routed.isError).toBeUndefined();
    const missing = await server.callTool("nope", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools().length).toBe(server.tools.length);
  });
});
