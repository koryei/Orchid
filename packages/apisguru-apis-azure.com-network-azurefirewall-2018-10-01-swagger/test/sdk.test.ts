import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AzureFirewallClient,
  SDK_ENDPOINTS,
  createClient,
  type AzureFirewall,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const FIREWALL = "azurefirewall";

const sampleFirewall: AzureFirewall = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/azureFirewalls/${FIREWALL}`,
  location: "West US",
  name: FIREWALL,
  tags: { key1: "value1" },
  type: "Microsoft.Network/azureFirewalls",
  properties: {
    provisioningState: "Succeeded",
    ipConfigurations: [{ name: "azureFirewallIpConfiguration", properties: { privateIPAddress: "10.0.0.0" } }],
  },
};

const FIREWALL_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls";
const firewallRoot = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/azureFirewalls`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls",
      `GET ${FIREWALL_TEMPLATE}`,
      `DELETE ${FIREWALL_TEMPLATE}/{azureFirewallName}`,
      `GET ${FIREWALL_TEMPLATE}/{azureFirewallName}`,
      `PUT ${FIREWALL_TEMPLATE}/{azureFirewallName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AzureFirewallClient", () => {
  test("listAllAzureFirewalls targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleFirewall], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AzureFirewallClient({ fetch, token: "secret-token" });
    const result = await client.listAllAzureFirewalls(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/azureFirewalls`);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAzureFirewalls scopes the request to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAzureFirewalls(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(firewallRoot);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("getAzureFirewall encodes every path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFirewall));
    const client = new AzureFirewallClient({ fetch });
    const result = await client.getAzureFirewall(SUBSCRIPTION, RESOURCE_GROUP, FIREWALL);
    expect(result).toEqual(sampleFirewall);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${firewallRoot}/${FIREWALL}`);
  });

  test("createOrUpdateAzureFirewall sends a JSON body and deleteAzureFirewall resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleFirewall) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdateAzureFirewall(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      FIREWALL,
      sampleFirewall
    );
    expect(created).toEqual(sampleFirewall);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleFirewall);

    await expect(client.deleteAzureFirewall(SUBSCRIPTION, RESOURCE_GROUP, FIREWALL)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${firewallRoot}/${FIREWALL}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [sampleFirewall] })
    );
    const client = new AzureFirewallClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllAzureFirewalls(SUBSCRIPTION)).resolves.toEqual({ value: [sampleFirewall] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new AzureFirewallClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getAzureFirewall(SUBSCRIPTION, RESOURCE_GROUP, FIREWALL)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("azure_firewalls_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "fw" }] }));
    const tools = createMcpTools(new AzureFirewallClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_firewalls_list_all");
    if (!tool) {
      throw new Error("azure_firewalls_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"fw"}]}');
  });

  test("azure_firewalls_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AzureFirewallClient({ fetch }));
    const invalid = await server.callTool("azure_firewalls_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("azure_firewalls_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      azureFirewallName: FIREWALL,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("azure_firewalls_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFirewall));
    const server = createMcpServer(new AzureFirewallClient({ fetch }));
    const result = await server.callTool("azure_firewalls_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      azureFirewallName: FIREWALL,
      body: { location: "West US", tags: { key1: "value1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US", tags: { key1: "value1" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("AzureFirewallClient hardening", () => {
  test("rejects path traversal in path parameters", async () => {
    const client = new AzureFirewallClient({ fetch: mockFetch(() => json({})).fetch });
    const error = await client.getAzureFirewall(SUBSCRIPTION, "../secrets", FIREWALL).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("Path traversal segment rejected");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = new AzureFirewallClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    const error = await client.listAllAzureFirewalls(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(String(error)).toContain("Malformed JSON response");
  });

  test("rejects non-HTTP base URLs (SSRF guard)", () => {
    const client = new AzureFirewallClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers")).toThrow();
  });

  test("azure_firewalls_delete tool resolves the long-running delete", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new AzureFirewallClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_firewalls_delete");
    if (!tool) {
      throw new Error("azure_firewalls_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      azureFirewallName: FIREWALL,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
