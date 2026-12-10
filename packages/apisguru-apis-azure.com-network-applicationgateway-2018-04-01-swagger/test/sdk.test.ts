import { describe, expect, test } from "bun:test";
import { API_PATHS, ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUB = "subid";
const RG = "rg1";
const GW = "appgw";

function fill(template: string): string {
  return template
    .replace("{subscriptionId}", SUB)
    .replace("{resourceGroupName}", RG)
    .replace("{applicationGatewayName}", GW);
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(`GET ${API_PATHS.availableSslOptions}`);
    expect(keys).toContain(`POST ${API_PATHS.backendHealth}`);
    expect(keys).toContain(`DELETE ${API_PATHS.applicationGateway}`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("ApplicationGateways_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getApplicationGateway fills path params and sends api-version plus bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: `${GW}-id`, name: GW, location: "westus" }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const gateway = await client.getApplicationGateway(SUB, RG, GW);
    expect(gateway.name).toBe(GW);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(fill(API_PATHS.applicationGateway));
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAvailableSslOptions and predefined policy calls hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAvailableSslOptions(SUB);
    await client.listAvailableSslPredefinedPolicies(SUB);
    await client.getSslPredefinedPolicy(SUB, "AppGwSslPolicy20150501");
    await client.listAvailableWafRuleSets(SUB);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      fill(API_PATHS.availableSslOptions),
      fill(API_PATHS.availableSslPredefinedPolicies),
      `${fill(API_PATHS.availableSslPredefinedPolicies)}/AppGwSslPolicy20150501`,
      fill(API_PATHS.availableWafRuleSets),
    ]);
  });

  test("list operations target subscription and resource-group collections", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: GW }] }));
    const client = new OrchidClient({ fetch });
    const all = await client.listAllApplicationGateways(SUB);
    const inGroup = await client.listApplicationGateways(SUB, RG);
    expect(all.value?.[0]?.name).toBe(GW);
    expect(inGroup.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(fill(API_PATHS.applicationGatewaysBySubscription));
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(fill(API_PATHS.applicationGatewaysByResourceGroup));
  });

  test("createOrUpdate sends JSON body with PUT and returns the gateway", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateApplicationGateway(SUB, RG, GW, {
      location: "westus",
      tags: { env: "test" },
    });
    expect(created.name).toBe(GW);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
  });

  test("updateApplicationGatewayTags PATCHes the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateApplicationGatewayTags(SUB, RG, GW, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("backendHealth forwards $expand and handles an accepted empty response", async () => {
    const expanded = mockFetch(() => json({ backendAddressPools: [{ backendAddressPool: { id: "pool" } }] }));
    const client = new OrchidClient({ fetch: expanded.fetch });
    const health = await client.backendHealth(SUB, RG, GW, { expand: "BackendAddressPool" });
    expect(health?.backendAddressPools?.[0]?.backendAddressPool?.id).toBe("pool");
    const url = new URL(expanded.calls[0]?.url ?? "");
    expect(url.pathname).toBe(fill(API_PATHS.backendHealth));
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool");

    const accepted = mockFetch(() => new Response(null, { status: 202 }));
    const second = new OrchidClient({ fetch: accepted.fetch });
    await expect(second.backendHealth(SUB, RG, GW)).resolves.toBeUndefined();
    expect(accepted.calls[0]?.method).toBe("POST");
  });

  test("start, stop and delete return void on 200/202/204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      new Response(null, { status: call === 1 ? 200 : call === 2 ? 202 : 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.startApplicationGateway(SUB, RG, GW)).resolves.toBeUndefined();
    await expect(client.stopApplicationGateway(SUB, RG, GW)).resolves.toBeUndefined();
    await expect(client.deleteApplicationGateway(SUB, RG, GW)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(fill(API_PATHS.start));
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(fill(API_PATHS.stop));
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listApplicationGateways(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getApplicationGateway(SUB, RG, GW).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAllApplicationGateways(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllApplicationGateways(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAllApplicationGateways(SUB, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/subid")).toThrow("Unsupported protocol");
    const originClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => originClient.buildUrl("https://evil.test/steal")).toThrow("origin mismatch");
    expect(() => originClient.buildUrl("//evil.test/steal")).toThrow("origin mismatch");
  });

  test("encodes path parameters and rejects CRLF in header values", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }));
    const client = new OrchidClient({ fetch });
    await client.getApplicationGateway(SUB, "rg/../evil", GW);
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("rg%2F..%2Fevil");

    const evil = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(evil.listAllApplicationGateways(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("per-call apiVersion overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, apiVersion: "2020-01-01" });
    await client.listAllApplicationGateways(SUB, { apiVersion: "2018-04-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-04-01");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("get_application_gateway handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW, location: "westus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_application_gateway");
    if (!tool) {
      throw new Error("get_application_gateway tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: GW, location: "westus" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(fill(API_PATHS.applicationGateway));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_application_gateway", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_application_gateway", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("backend_health tool forwards $expand and returns ok for empty responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_health", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      expand: "BackendHttpSettings",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("BackendHttpSettings");
  });

  test("create_or_update tool sends the nested body payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_or_update_application_gateway", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      body: { location: "westus", properties: { sku: { name: "Standard_Medium" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { sku: { name: "Standard_Medium" } },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
