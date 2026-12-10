import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const firewall: AzureFirewall = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/azureFirewalls/azurefirewall",
  location: "West US",
  name: "azurefirewall",
  type: "Microsoft.Network/azureFirewalls",
  tags: { key1: "value1" },
  zones: [],
  properties: { provisioningState: "Succeeded", threatIntelMode: "Alert" },
};

const base = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  azureFirewallName: "azurefirewall",
};

describe("SDK endpoint manifest", () => {
  test("covers all six OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(6);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription-scoped collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [firewall] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listAll({ subscriptionId: "subid" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/azureFirewalls");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("list scopes to a resource group and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch });
    const result = await client.list({ ...base, apiVersion: "2020-01-01" });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/azureFirewalls"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("get encodes path parameters and decodes the firewall payload", async () => {
    const { fetch, calls } = mockFetch(() => json(firewall));
    const client = new OrchidClient({ fetch });
    const result = await client.get({ ...base, resourceGroupName: "rg 1/x" });
    expect(result.name).toBe("azurefirewall");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201%2Fx/providers/Microsoft.Network/azureFirewalls/azurefirewall"
    );
  });

  test("createOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(firewall, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate(base, { location: "West US", tags: { a: "b" } });
    expect(result.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US", tags: { a: "b" } });
  });

  test("updateTags patches tags on an existing firewall", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...firewall, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateTags(base, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete(base)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(firewall)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(base)).resolves.toMatchObject({ name: "azurefirewall" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(base).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(base)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listAll({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ value: [firewall] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_firewalls_list_all");
    if (!tool) {
      throw new Error("azure_firewalls_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("azure_firewalls_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("azure_firewalls_get", base);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete, update_tags and create_or_update handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(firewall)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("azure_firewalls_delete", base)).isError).toBeUndefined();
    const patched = await server.callTool("azure_firewalls_update_tags", { ...base, tags: { a: "b" } });
    expect(patched.isError).toBeUndefined();
    const created = await server.callTool("azure_firewalls_create_or_update", { ...base, firewall: {} });
    expect(created.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH", "PUT"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
