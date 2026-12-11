import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: string;
}

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

type Responder = (call: Recorded, index: number) => Response;

function startServer(responder: Responder): MockServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const query: Record<string, string> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      const call: Recorded = { method: request.method, pathname: url.pathname, query, headers, body };
      calls.push(call);
      return responder(call, calls.length - 1);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const itemScope = { ...scope, portalConfigId: "default" };
const templateUrl =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs";
const resolvedPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalconfigs";

let active: MockServer | null = null;

function server(responder: Responder): MockServer {
  active = startServer(responder);
  return active;
}

afterEach(() => {
  if (active) {
    active.stop();
    active = null;
  }
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain(`GET ${templateUrl}`);
    expect(keys).toContain(`HEAD ${templateUrl}/{portalConfigId}`);
    expect(keys).toContain(`GET ${templateUrl}/{portalConfigId}`);
    expect(keys).toContain(`PATCH ${templateUrl}/{portalConfigId}`);
    expect(keys).toContain(`PUT ${templateUrl}/{portalConfigId}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("lists portal configurations with the api-version query", async () => {
    const mock = server(() => json({ value: [{ name: "default" }], nextLink: null }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope });
    const response = await client.portalConfigListByService(scope);
    expect(response.status).toBe(200);
    expect(response.data).toEqual({ value: [{ name: "default" }], nextLink: null });
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.pathname).toBe(resolvedPath);
    expect(mock.calls[0]?.query["api-version"]).toBe("2023-09-01-preview");
    expect(mock.calls[0]?.headers["accept"]).toBe("application/json");
  });

  test("gets the entity tag from a HEAD response", async () => {
    const mock = server(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = createClient({ baseUrl: mock.baseUrl, ...scope });
    const response = await client.portalConfigGetEntityTag(itemScope);
    expect(response.status).toBe(200);
    expect(response.headers.get("ETag")).toBe("\"abc\"");
    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(mock.calls[0]?.pathname).toBe(`${resolvedPath}/default`);
  });

  test("gets one portal configuration and decodes JSON", async () => {
    const payload = { properties: { enabled: true, delegations: {} }, name: "default" };
    const mock = server(() => json(payload));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope });
    const response = await client.portalConfigGet(itemScope);
    expect(response.data).toEqual(payload);
    expect(mock.calls[0]?.query["api-version"]).toBe("2023-09-01-preview");
  });

  test("updates with PATCH, If-Match header and JSON body", async () => {
    const mock = server(() => json({ name: "default", properties: { enabled: false } }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope });
    const body = { properties: { enabled: false } };
    await client.portalConfigUpdate({ ...itemScope, body, ifMatch: "\"etag-1\"" });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.headers["if-match"]).toBe("\"etag-1\"");
    expect(mock.calls[0]?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("creates or updates with PUT and returns the created contract", async () => {
    const created = { name: "default", id: "portal" };
    const mock = server(() => json(created, 201));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope });
    const response = await client.portalConfigCreateOrUpdate({
      ...itemScope,
      body: { properties: { enabled: true } },
      ifMatch: "*",
    });
    expect(response.status).toBe(201);
    expect(response.data).toEqual(created);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers["if-match"]).toBe("*");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const mock = server((_call, index) =>
      index === 0 ? json({ error: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.portalConfigListByService(scope);
    expect(response.status).toBe(200);
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces ApiError for a non-retryable 400 response", async () => {
    const mock = server(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope, maxRetries: 3 });
    const error = await client.portalConfigGet(itemScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ error: { code: "BadRequest" } });
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = server(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope, maxRetries: 0 });
    await expect(client.portalConfigGet(itemScope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/portalconfigs")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection through If-Match", async () => {
    const mock = server(() => json({}));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope });
    await expect(
      client.portalConfigUpdate({ ...itemScope, body: {}, ifMatch: "a\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls).toHaveLength(0);
  });

  test("encodes path traversal style identifiers", async () => {
    const mock = server(() => json({}));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, ...scope });
    await client.portalConfigGet({ ...itemScope, portalConfigId: "../secrets" });
    expect(mock.calls[0]?.pathname).toBe(`${resolvedPath}/..%2Fsecrets`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(`GET ${templateUrl}`);
    expect(keys).toContain(`HEAD ${templateUrl}/{portalConfigId}`);
    expect(keys).toContain(`PUT ${templateUrl}/{portalConfigId}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_config_get handler executes the SDK call", async () => {
    const mock = server(() => json({ name: "default" }));
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl, ...scope }));
    const tool = tools.find((entry) => entry.name === "portal_config_get");
    if (!tool) {
      throw new Error("portal_config_get tool missing");
    }
    const result = await tool.handler(itemScope);
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as Record<string, unknown>;
    expect(parsed["status"]).toBe(200);
    expect(parsed["data"]).toEqual({ name: "default" });
  });

  test("portal_config_update reports HTTP failures as tool errors", async () => {
    const mock = server(() => json({ error: "conflict" }, 409));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, ...scope }));
    const failure = await mcp.callTool("portal_config_update", {
      ...itemScope,
      ifMatch: "\"x\"",
      body: { properties: {} },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("invalid input is rejected by the Zod schema", async () => {
    const mcp = createMcpServer(new OrchidClient());
    const result = await mcp.callTool("portal_config_list_by_service", { subscriptionId: "" });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools matches tools", async () => {
    const mcp = createMcpServer(new OrchidClient());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(5);
    expect(mcp.tools).toHaveLength(5);
  });
});
