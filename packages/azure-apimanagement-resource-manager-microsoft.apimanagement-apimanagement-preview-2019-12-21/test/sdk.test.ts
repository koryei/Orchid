import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body as string | undefined });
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const SERVICE = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain(
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/regenerateKey`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listGateways encodes the scope path, api-version and paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "gw" }], nextLink: "next" }));
    const client = createClient({ fetch, ...scope });
    const result = await client.listGateways({ top: 5, skip: 2 });
    expect(result.value).toEqual([{ name: "gw" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/gateways`);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and per-call If-Match header on gateway update", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, ...scope, token: "secret-token" });
    const result = await client.updateGateway({ gatewayId: "gw 1", body: { properties: {} }, ifMatch: "etag-1" });
    expect(result.status).toBe(204);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: {} }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/gateways/gw%201`);
  });

  test("HEAD entity tag probe reports existence and the ETag header", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc"' } }));
    const client = new OrchidClient({ fetch, ...scope });
    const result = await client.getGatewayEntityTag({ gatewayId: "gw" });
    expect(result).toEqual({ exists: true, etag: '"abc"' });
  });

  test("hostname configuration CRUD targets the nested collection", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: "hc", properties: { hostname: "api.example.test" } }, 200)
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, ...scope });
    const created = await client.createOrUpdateGatewayHostnameConfiguration({
      gatewayId: "gw",
      hcId: "hc1",
      body: { properties: { hostname: "api.example.test" } },
    });
    expect(created.name).toBe("hc");
    const deleted = await client.deleteGatewayHostnameConfiguration({ gatewayId: "gw", hcId: "hc1" });
    expect(deleted.status).toBe(204);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/gateways/gw/hostnameConfigurations/hc1`);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("gateway API association operations round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "api-1" }, 201) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, ...scope });
    const api = await client.createOrUpdateGatewayApi({ gatewayId: "gw", apiId: "api-1", body: { properties: {} } });
    expect(api.name).toBe("api-1");
    await client.deleteGatewayApi({ gatewayId: "gw", apiId: "api-1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/gateways/gw/apis/api-1`);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ primary: "p", secondary: "s" })
    );
    const client = new OrchidClient({ fetch, ...scope, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGatewayKeys({ gatewayId: "gw" })).resolves.toEqual({ primary: "p", secondary: "s" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, ...scope, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.generateGatewayToken({ gatewayId: "gw", body: { keyType: "primary" } }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, ...scope, maxRetries: 3 });
    await expect(client.getGateway({ gatewayId: "gw" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, ...scope, maxRetries: 0 });
    await expect(client.getGateway({ gatewayId: "gw" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, ...scope, maxRetries: 0 });
    await expect(client.getGateway({ gatewayId: "gw", signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps requests on the base origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/gateways")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl("/gateways");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
  });

  test("throws when a required scope value is missing", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(client.listGateways()).rejects.toThrow("resourceGroupName is required");
    await expect(client.listGateways({ resourceGroupName: "rg" })).rejects.toThrow("serviceName is required");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateway_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "gw-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, ...scope }));
    const tool = tools.find((entry) => entry.name === "gateway_list_by_service");
    if (!tool) {
      throw new Error("gateway_list_by_service tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "gw-1" }] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("gateway_generate_token validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, ...scope }));
    const invalid = await server.callTool("gateway_generate_token", { gatewayId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("gateway_generate_token", { gatewayId: "gw", body: { keyType: "primary" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("gateway_api_get_entity_tag returns the ETag payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const server = createMcpServer(new OrchidClient({ fetch, ...scope }));
    const result = await server.callTool("gateway_api_get_entity_tag", { gatewayId: "gw", apiId: "api-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ exists: true, etag: '"v2"' }));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, ...scope }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
