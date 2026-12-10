import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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
const RG_NAME = "rg1";
const HUB_PAYLOAD: ListResult = {
  value: [{ name: "virtualHub1", type: "Microsoft.Network/virtualHubs", location: "West US" }],
};

describe("SDK endpoint manifest", () => {
  test("declares 43 unique operations with method, path and operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(43);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(43);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile"
    );
    expect(
      SDK_ENDPOINTS.every(
        (endpoint) =>
          endpoint.path.startsWith("/") && endpoint.operationId.length > 0 && endpoint.method.length > 0
      )
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualHubsList hits the subscription path with api-version and Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualHubsList({ subscriptionId: SUB });
    expect(result).toEqual(HUB_PAYLOAD);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/virtualHubs`);
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualWansGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "wan1" }));
    const client = createClient({ fetch });
    const result = await client.virtualWansGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      virtualWanName: "wan 1",
    });
    expect(result).toEqual({ name: "wan1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Network/virtualWans/wan%201"
    );
  });

  test("virtualHubsCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const created = { name: "virtualHub2", location: "West US" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualHubsCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG_NAME, virtualHubName: "virtualHub2" },
      { location: "West US" }
    );
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });

  test("vpnConnectionsGet builds the nested connection path and vpnGatewaysDelete handles 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "vpnConnection1" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const connection = await client.vpnConnectionsGet({
      subscriptionId: SUB,
      resourceGroupName: RG_NAME,
      gatewayName: "gateway1",
      connectionName: "vpnConnection1",
    });
    expect(connection).toEqual({ name: "vpnConnection1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG_NAME}/providers/Microsoft.Network/vpnGateways/gateway1/vpnConnections/vpnConnection1`
    );
    const deleted = await client.vpnGatewaysDelete({
      subscriptionId: SUB,
      resourceGroupName: RG_NAME,
      gatewayName: "gateway1",
    });
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(HUB_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualHubsList({ subscriptionId: SUB })).resolves.toEqual(HUB_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError carrying status and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualHubsList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.virtualHubsList({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualHubsList({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and empty path parameters", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Network/virtualHubs")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient().virtualHubsGet({ subscriptionId: "", resourceGroupName: "rg1", virtualHubName: "h" })
    ).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient().vpnConnectionsGet({
        subscriptionId: "s",
        resourceGroupName: "rg1",
        gatewayName: "g",
        connectionName: "",
      })
    ).toThrow("Missing required path parameter");
  });

  test("keeps the requested origin when building URLs from a custom base", () => {
    const url = new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl(
      "/subscriptions/s/providers/Microsoft.Network/vpnSites",
      { "api-version": "2018-12-01", skipped: undefined }
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(url.searchParams.has("skipped")).toBe(false);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.virtualHubsList({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualHubsList({ subscriptionId: SUB }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(43);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(43);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_hubs_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_hubs_list");
    if (!tool) {
      throw new Error("virtual_hubs_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HUB_PAYLOAD));
    expect(calls[0]?.method).toBe("GET");
  });

  test("virtual_hubs_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_hubs_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_hubs_get", {
      subscriptionId: SUB,
      resourceGroupName: RG_NAME,
      virtualHubName: "virtualHub1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("supported_security_providers returns serialized data and unknown tools error", async () => {
    const payload = { supportedProviders: [{ name: "AzureFirewall", type: "Native", url: "" }] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("supported_security_providers", {
      subscriptionId: SUB,
      resourceGroupName: RG_NAME,
      virtualWanName: "wan1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(43);
  });

  test("p2s_vpn_gateways_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "p2s_vpn_gateways_delete");
    if (!tool) {
      throw new Error("p2s_vpn_gateways_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG_NAME,
      gatewayName: "p2sVpnGateway1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("vpn_sites_configuration_download posts the request body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("vpn_sites_configuration_download", {
      subscriptionId: SUB,
      resourceGroupName: RG_NAME,
      virtualWanName: "wan1",
      body: {
        vpnSites: ["/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/vpnSites/vpnSite1"],
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG_NAME}/providers/Microsoft.Network/virtualWans/wan1/vpnConfiguration`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      vpnSites: ["/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/vpnSites/vpnSite1"],
    });
  });
});
