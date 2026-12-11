import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

type Responder = (request: Recorded, call: number) => Response;

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

const servers: MockServer[] = [];

function startServer(responder: Responder): MockServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const recorded: Recorded = {
        url: url.toString(),
        method: request.method,
        headers: request.headers,
        body: await request.text(),
      };
      calls.push(recorded);
      return responder(recorded, calls.length);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

const servicePath = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};
const configPath = { ...servicePath, portalConfigId: "default" };
const resourceUrl =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalconfigs";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs`,
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPortalConfigs hits the collection path with api-version and bearer auth", async () => {
    const collection = { value: [{ id: "cfg-1", name: "default" }], count: 1 };
    const server = startServer(() => json(collection));
    const client = new OrchidClient({ baseUrl: server.baseUrl, token: "secret-token" });

    const result = await client.listPortalConfigs(servicePath);

    expect(result).toEqual(collection);
    expect(server.calls).toHaveLength(1);
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    expect(new URL(call?.url ?? "").pathname).toBe(resourceUrl);
    expect(new URL(call?.url ?? "").searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getPortalConfig reads one configuration and forwards If-None-Match", async () => {
    const config = { id: "cfg-1", name: "default", properties: { enableBasicAuth: true } };
    const server = startServer(() => json(config));
    const client = createClient({ baseUrl: server.baseUrl });

    const result = await client.getPortalConfig({ ...configPath, ifNoneMatch: "W/\"abc\"" });

    expect(result).toEqual(config);
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    expect(new URL(call?.url ?? "").pathname).toBe(`${resourceUrl}/default`);
    expect(call?.headers.get("If-None-Match")).toBe("W/\"abc\"");
    expect(call?.headers.get("Authorization")).toBeNull();
  });

  test("getPortalConfigEntityTag issues HEAD and returns the ETag header", async () => {
    const server = startServer(() => new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });

    const result = await client.getPortalConfigEntityTag(configPath);

    expect(result).toEqual({ etag: "\"etag-1\"" });
    expect(server.calls[0]?.method).toBe("HEAD");
    expect(new URL(server.calls[0]?.url ?? "").pathname).toBe(`${resourceUrl}/default`);
  });

  test("updatePortalConfig sends a PATCH body with If-Match", async () => {
    const server = startServer(() => json({ id: "cfg-1", properties: { enableBasicAuth: false } }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    const body = { properties: { enableBasicAuth: false } };

    const result = await client.updatePortalConfig({ ...configPath, ifMatch: "\"etag-1\"" }, body);

    expect(result).toEqual({ id: "cfg-1", properties: { enableBasicAuth: false } });
    const call = server.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdatePortalConfig sends a PUT and returns the resource", async () => {
    const server = startServer(() => json({ id: "cfg-2", name: "default" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });

    const result = await client.createOrUpdatePortalConfig(
      { ...configPath, ifMatch: "\"etag-2\"" },
      { properties: { signin: { require: true } } }
    );

    expect(result).toEqual({ id: "cfg-2", name: "default" });
    expect(server.calls[0]?.method).toBe("PUT");
    expect(server.calls[0]?.headers.get("If-Match")).toBe("\"etag-2\"");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const server = startServer((_request, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listPortalConfigs(servicePath)).resolves.toEqual({ value: [] });
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after exhausting retries on 503", async () => {
    const server = startServer(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });

    const error = await client.getPortalConfig(configPath).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(server.calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = startServer(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ baseUrl: unauthorized.baseUrl, maxRetries: 3 });
    await expect(client.listPortalConfigs(servicePath)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = startServer(() => new Response("{not-json", { status: 200 }));
    const lenient = new OrchidClient({ baseUrl: broken.baseUrl, maxRetries: 0 });
    await expect(lenient.getPortalConfig(configPath)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const server = startServer(() => json({}));
    const client = new OrchidClient({ baseUrl: server.baseUrl });

    await expect(client.getPortalConfig({ ...configPath, portalConfigId: "../admin" })).rejects.toThrow(
      "Invalid path parameter"
    );
    await expect(
      client.updatePortalConfig({ ...configPath, ifMatch: "etag\r\nX-Injected: 1" }, { properties: {} })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(server.calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_config_list_by_service handler executes the SDK call", async () => {
    const server = startServer(() => json({ value: [{ id: "cfg-1" }] }));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.baseUrl }));
    const tool = tools.find((entry) => entry.name === "portal_config_list_by_service");
    if (!tool) {
      throw new Error("portal_config_list_by_service tool missing");
    }

    const result = await tool.handler(servicePath);

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"id\":\"cfg-1\"}]}");
    expect(server.calls).toHaveLength(1);
  });

  test("portal_config_update validates input and reports HTTP failures as tool errors", async () => {
    const server = startServer(() => json({ message: "precondition" }, 412));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 }));

    const invalid = await mcp.callTool("portal_config_update", { ...configPath, body: {} });
    expect(invalid.isError).toBe(true);

    const failure = await mcp.callTool("portal_config_update", {
      ...configPath,
      ifMatch: "etag",
      body: { properties: { enableBasicAuth: true } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
    expect(server.calls[0]?.method).toBe("PATCH");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = startServer(() => json({}));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));

    const result = await mcp.callTool("does_not_exist", {});

    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
