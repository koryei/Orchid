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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  gatewayId: "gw-1",
};

const servicePrefix = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const gatewayTemplate = `${servicePrefix}/gateways/{gatewayId}`;
const gatewayPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/gateways/gw-1";

const EXPECTED_ENDPOINTS = [
  `GET ${servicePrefix}/gateways`,
  `HEAD ${gatewayTemplate}`,
  `GET ${gatewayTemplate}`,
  `PUT ${gatewayTemplate}`,
  `PATCH ${gatewayTemplate}`,
  `DELETE ${gatewayTemplate}`,
  `POST ${gatewayTemplate}/listKeys`,
  `POST ${gatewayTemplate}/regenerateKey`,
  `POST ${gatewayTemplate}/generateToken`,
  `GET ${gatewayTemplate}/hostnameConfigurations`,
  `HEAD ${gatewayTemplate}/hostnameConfigurations/{hcId}`,
  `GET ${gatewayTemplate}/hostnameConfigurations/{hcId}`,
  `PUT ${gatewayTemplate}/hostnameConfigurations/{hcId}`,
  `DELETE ${gatewayTemplate}/hostnameConfigurations/{hcId}`,
  `GET ${gatewayTemplate}/apis`,
  `HEAD ${gatewayTemplate}/apis/{apiId}`,
  `PUT ${gatewayTemplate}/apis/{apiId}`,
  `DELETE ${gatewayTemplate}/apis/{apiId}`,
  `GET ${gatewayTemplate}/certificateAuthorities`,
  `HEAD ${gatewayTemplate}/certificateAuthorities/{certificateId}`,
  `GET ${gatewayTemplate}/certificateAuthorities/{certificateId}`,
  `PUT ${gatewayTemplate}/certificateAuthorities/{certificateId}`,
  `DELETE ${gatewayTemplate}/certificateAuthorities/{certificateId}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getGateway builds the ARM path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "gw-1", properties: { description: "edge" } }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const gateway = await client.getGateway(scope);
    expect(gateway.properties?.description).toBe("edge");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(gatewayPath);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listGateways forwards OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "gw-1" }], count: 1 }));
    const client = createClient({ fetch });
    const page = await client.listGateways({ ...scope, filter: "name eq 'gw-1'", top: 5, skip: 10 });
    expect(page.count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/gateways"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'gw-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
  });

  test("getGatewayEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = new OrchidClient({ fetch });
    const tag = await client.getGatewayEntityTag(scope);
    expect(tag.etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateGateway serialises the body and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "gw-1", properties: { description: "new" } }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateGateway(scope, { properties: { description: "new" } });
    expect(created.properties?.description).toBe("new");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "new" } });
  });

  test("updateGateway sends the mandatory If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "gw-1" }));
    const client = new OrchidClient({ fetch });
    await client.updateGateway(scope, { properties: { description: "patched" } }, { ifMatch: "\"etag-1\"" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
  });

  test("deleteGateway resolves on a 204 empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteGateway(scope, { ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("listGatewayKeys and generateGatewayToken post to their action paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listKeys") ? json({ primary: "p", secondary: "s" }) : json({ value: "token" })
    );
    const client = new OrchidClient({ fetch });
    const keys = await client.listGatewayKeys(scope);
    const token = await client.generateGatewayToken(scope, { keyType: "primary", expiry: "2025-01-01T00:00:00Z" });
    expect(keys.primary).toBe("p");
    expect(token.value).toBe("token");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${gatewayPath}/listKeys`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${gatewayPath}/generateToken`);
    expect(calls[1]?.method).toBe("POST");
  });

  test("regenerateGatewayKey resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.regenerateGatewayKey(scope, { keyType: "secondary" })).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${gatewayPath}/regenerateKey`);
  });

  test("hostname configuration and certificate authority paths are encoded", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/hc%201") ? json({ id: "hc" }) : json({ id: "ca" })
    );
    const client = new OrchidClient({ fetch });
    await client.getGatewayHostnameConfiguration({ ...scope, hcId: "hc 1" });
    await client.getGatewayCertificateAuthority({ ...scope, certificateId: "cert/1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${gatewayPath}/hostnameConfigurations/hc%201`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${gatewayPath}/certificateAuthorities/cert%2F1`);
  });

  test("gateway API association uses PUT and DELETE on the api path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: "api-1" }, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const api = await client.createOrUpdateGatewayApi({ ...scope, apiId: "api-1" }, { properties: {} });
    expect(api.id).toBe("api-1");
    await expect(client.deleteGatewayApi({ ...scope, apiId: "api-1" })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${gatewayPath}/apis/api-1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGatewayApis(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGateway(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listGatewayKeys(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGateway(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getGateway(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols on the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/gateways", {})).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(client.getGateway(scope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(keys).size).toBe(keys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateway_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: "gw-1", properties: { description: "edge" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gateway_get");
    if (!tool) {
      throw new Error("gateway_get tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").properties.description).toBe("edge");
  });

  test("gateway_list_keys handler returns the keys payload", async () => {
    const { fetch } = mockFetch(() => json({ primary: "p", secondary: "s" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("gateway_list_keys", scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").secondary).toBe("s");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("gateway_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("gateway_get", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("destructive tools require an If-Match value", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 204 })).fetch })
    );
    const missing = await server.callTool("gateway_delete", scope);
    expect(missing.isError).toBe(true);
    const accepted = await server.callTool("gateway_delete", { ...scope, ifMatch: "*" });
    expect(accepted.isError).toBeUndefined();
    expect(accepted.content[0]?.text).toBe("deleted");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
