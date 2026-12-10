import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  SDK_TAGS,
  createClient,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, inputSchemaFor, toolName } from "../src/mcp";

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

describe("endpoint manifest", () => {
  test("covers every path and method with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(200);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(
      SDK_ENDPOINTS.some((entry) => entry.method === "GET" && entry.path === "/application/entity/account/list")
    ).toBe(true);
    expect(
      SDK_ENDPOINTS.some((entry) => entry.method === "POST" && entry.path === "/application/entity/account/bulk")
    ).toBe(true);
  });

  test("exposes the documented resources", () => {
    expect(SDK_TAGS).toContain("account");
    expect(SDK_TAGS).toContain("internalUser");
    expect(SDK_TAGS.length).toBeGreaterThan(30);
  });
});

describe("OrchidClient", () => {
  test("call() dispatches by operationId and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "1" }]));
    const client = new OrchidClient({ fetch });
    const result = await client.call<{ id: string }[]>("getAccountCollection");
    expect(result).toEqual([{ id: "1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://app.api2crm.com/application/entity/account/list");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() rejects unknown operation ids", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("nope")).rejects.toThrow("Unknown operation: nope");
  });

  test("sends key headers, path params, query params and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }, 201));
    const client = new OrchidClient({ fetch, userKey: "user-key", applicationKey: "app-key" });
    const result = await client.invoke("PUT", "/application/entity/account/{account_id}", {
      path: { account_id: "acc 1" },
      query: { expand: "owner", page: 2, empty: "", skip: undefined },
      headers: { "X-API2CRM-NATIVE-ENABLE": "true" },
      body: { name: "Acme" },
    });
    expect(result).toEqual({ ok: true });
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.url).toBe("https://app.api2crm.com/application/entity/account/acc%201?expand=owner&page=2");
    expect(call?.headers.get("X-API2CRM-USER-KEY")).toBe("user-key");
    expect(call?.headers.get("X-API2CRM-APPLICATION-KEY")).toBe("app-key");
    expect(call?.headers.get("X-API2CRM-NATIVE-ENABLE")).toBe("true");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ name: "Acme" }));
  });

  test("buildUrl rejects missing path params, unsupported protocols and origin drift", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/application/entity/account/{account_id}")).toThrow("Missing path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/application")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test/api" }).buildUrl("/application")).not.toThrow();
    expect(pathParamNames("/application/entity/{entity_id}/{entity_item_id}")).toEqual([
      "entity_id",
      "entity_item_id",
    ]);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getApplicationCountCollection")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("getPlatformCollection").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("getEntityCollection")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getEntityCollection")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getEntityCollection", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("getEntityCollection", { headers: { "X-Test": "a\r\nInjected: 1" } as Record<string, string> })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are semantic", () => {
    expect(toolName("GET", "/application/entity/account/list")).toBe("get_application_entity_account_list");
    expect(toolName("GET", "/application/entity/account/{account_id}")).toBe(
      "get_application_entity_account_byAccountId"
    );
  });

  test("path parameter schemas are required and typed", () => {
    const schema = inputSchemaFor("/application/entity/account/{account_id}", 1);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ path: { account_id: "abc" } }).success).toBe(true);
    expect(schema.safeParse({ path: { account_id: 7 }, body: { name: "x" } }).success).toBe(true);
    expect(schema.safeParse({ path: { account_id: true } }).success).toBe(false);
  });

  test("handler executes the SDK call for a GET endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getAccountCollection");
    if (!tool) {
      throw new Error("account collection tool missing");
    }
    const result = await tool.handler({ query: { page: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":1}]");
    expect(calls[0]?.url).toBe("https://app.api2crm.com/application/entity/account/list?page=1");
  });

  test("handler forwards a POST body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new" }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "createAccountEntity");
    if (!tool) {
      throw new Error("account create tool missing");
    }
    const result = await tool.handler({ body: { name: "Acme" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Acme" }));
  });

  test("server reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool(toolName("GET", "/application/entity/account/{account_id}"), {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(toolName("GET", "/application/entity/account/list"), {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-data2crm.com-1-swagger");
  });
});
