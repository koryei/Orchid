import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  buildPath,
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

const SUB = "sub-1";
const RG = "rg1";

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("buildPath percent-encodes parameters and rejects missing ones", () => {
    expect(buildPath("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b c" })).toBe(
      "/subscriptions/a%2Fb%20c/x"
    );
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });
});

describe("OrchidClient", () => {
  test("virtualHubsList sends api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "hub1" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.virtualHubsList({ subscriptionId: SUB });
    expect(result.value?.[0]).toEqual({ name: "hub1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/virtualHubs`);
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualHubsGet interpolates path params and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/subscriptions/sub-1/hub" }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const hub = await client.virtualHubsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualHubName: "hub1",
      apiVersion: "2019-01-01",
    });
    expect(hub).toEqual({ id: "/subscriptions/sub-1/hub" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualHubs/hub1`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("virtualHubsUpdateTags sends a JSON PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new OrchidClient({ fetch });
    await client.virtualHubsUpdateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualHubName: "hub1",
      body: { tags: { env: "prod" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("vpnSitesConfigurationDownload posts the configuration request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.vpnSitesConfigurationDownload({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualWANName: "wan1",
      body: { outputBlobSasUrl: "https://blob.example/x", vpnSites: [{ id: "/site1" }] },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualWans/wan1/vpnConfiguration`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      outputBlobSasUrl: "https://blob.example/x",
      vpnSites: [{ id: "/site1" }],
    });
  });

  test("vpnConnectionsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.vpnConnectionsDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      gatewayName: "gw1",
      connectionName: "conn1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.vpnSitesList({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.vpnGatewaysList({ subscriptionId: SUB }).catch((err: unknown) => err);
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
    await expect(client.virtualWansList({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualHubsList({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.vpnSitesList({ subscriptionId: SUB }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and keeps absolute-looking paths same-origin", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const other = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = other.buildUrl("https://evil.test/steal");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.vpnSitesList({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("vpn_sites_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "site1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vpn_sites_list");
    if (!tool) {
      throw new Error("vpn_sites_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "site1" }] });
    expect(calls[0]?.method).toBe("GET");
  });

  test("virtual_hubs_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_hubs_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_hubs_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualHubName: "hub1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
