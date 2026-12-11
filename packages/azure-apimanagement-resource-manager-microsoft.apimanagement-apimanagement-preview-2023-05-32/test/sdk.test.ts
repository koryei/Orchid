import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const REGIONS_TEMPLATE = `${SERVICE_TEMPLATE}/regions`;

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const RESOURCE_GROUP = "orchid-rg";
const SERVICE_NAME = "orchid-apim";
const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const REGIONS = {
  value: [
    { name: "West US", isMasterRegion: true },
    { name: "East US", isMasterRegion: false },
  ],
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const servers: MockServer[] = [];

function startServer(handler: (call: Recorded, index: number) => Response): MockServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const record: Recorded = {
        url: new URL(request.url),
        method: request.method,
        headers: new Headers(request.headers),
      };
      calls.push(record);
      return handler(record, calls.length);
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

afterEach(() => {
  for (const mock of servers.splice(0)) {
    mock.stop();
  }
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${REGIONS_TEMPLATE}`]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("regionListByService hits the regions path with api-version and auth", async () => {
    const server = startServer(() => json(REGIONS));
    const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: "token-123" });
    const result = await client.regionListByService(SERVICE_PARAMS);
    expect(result).toEqual(REGIONS);
    expect(server.calls).toHaveLength(1);
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(`${SERVICE_PATH}/regions`);
    expect(call?.url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    expect(call?.headers.get("accept")).toBe("application/json");
    expect(call?.headers.get("authorization")).toBe("Bearer token-123");
  });

  test("resolves async access tokens lazily and honours an apiVersion override", async () => {
    const server = startServer(() => json(REGIONS));
    let refreshes = 0;
    const client = createClient({
      baseUrl: server.baseUrl,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.regionListByService(SERVICE_PARAMS, { apiVersion: "2024-01-01" });
    expect(refreshes).toBe(1);
    expect(server.calls[0]?.url.searchParams.get("api-version")).toBe("2024-01-01");
    expect(server.calls[0]?.headers.get("authorization")).toBe("Bearer token-1");
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const server = startServer((_call, index) =>
      index === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(REGIONS)
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.regionListByService(SERVICE_PARAMS)).resolves.toEqual(REGIONS);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces ApiError with the body when retries are exhausted", async () => {
    const server = startServer(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.regionListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(server.calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response and does not retry 404", async () => {
    const broken = startServer(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: broken.baseUrl, maxRetries: 0 });
    await expect(client.regionListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");

    const missing = startServer(() => json({ code: "NotFound", message: "missing" }, 404));
    const notFoundClient = new OrchidClient({ baseUrl: missing.baseUrl, maxRetries: 3 });
    await expect(notFoundClient.regionListByService(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(missing.calls).toHaveLength(1);
  });

  test("blocks path traversal and missing path parameters in buildUrl", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${REGIONS_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("region_list_by_service handler executes the SDK call", async () => {
    const server = startServer(() => json(REGIONS));
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.baseUrl }));
    const tool = tools.find((entry) => entry.name === "region_list_by_service");
    if (!tool) {
      throw new Error("region_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(REGIONS));
    expect(server.calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/regions`);
  });

  test("validates input, reports HTTP failures and rejects unknown tools", async () => {
    const server = startServer(() => json({ code: "NotFound", message: "missing" }, 404));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
    const invalid = await mcp.callTool("region_list_by_service", { ...SERVICE_PARAMS, serviceName: "1nvalid" });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("region_list_by_service", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
