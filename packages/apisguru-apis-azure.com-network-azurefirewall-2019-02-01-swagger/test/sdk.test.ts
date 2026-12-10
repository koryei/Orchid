import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AzureFirewallClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const subscriptionId = "subid";
const resourceGroupName = "rg1";
const azureFirewallName = "azurefirewall";

const firewall = {
  name: azureFirewallName,
  location: "West US",
  properties: { threatIntelMode: "Alert" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AzureFirewallClient", () => {
  test("listAll hits the subscription scope with the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [firewall] }));
    const client = new AzureFirewallClient({ fetch });
    const result = await client.listAll({ subscriptionId });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${subscriptionId}/providers/Microsoft.Network/azureFirewalls`);
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list scopes to a resource group and honours an explicit apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.list({ subscriptionId, resourceGroupName, apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Network/azureFirewalls`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("get encodes path parameters and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(firewall));
    const client = new AzureFirewallClient({ fetch });
    const resource = await client.get({ subscriptionId, resourceGroupName: "rg 1/a", azureFirewallName });
    expect(resource.name).toBe(azureFirewallName);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${subscriptionId}/resourceGroups/rg%201%2Fa/providers/Microsoft.Network/azureFirewalls/${azureFirewallName}`
    );
  });

  test("createOrUpdate sends a JSON body and reports the async operation location", async () => {
    const { fetch, calls } = mockFetch(() =>
      json(firewall, 201, { Location: "https://management.azure.com/operations/1", "Retry-After": "2" })
    );
    const client = new AzureFirewallClient({ fetch });
    const result = await client.createOrUpdate({
      subscriptionId,
      resourceGroupName,
      azureFirewallName,
      body: { location: "West US", properties: { threatIntelMode: "Alert" } },
    });
    expect(result.status).toBe(201);
    expect(result.location).toBe("https://management.azure.com/operations/1");
    expect(result.retryAfterMs).toBe(2000);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { threatIntelMode: "Alert" },
    });
  });

  test("remove accepts a 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AzureFirewallClient({ fetch });
    const result = await client.remove({ subscriptionId, resourceGroupName, azureFirewallName });
    expect(result.status).toBe(204);
    expect(result.body).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new AzureFirewallClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll({ subscriptionId })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AzureFirewallClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get({ subscriptionId, resourceGroupName, azureFirewallName }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new AzureFirewallClient({ fetch, maxRetries: 3 });
    await expect(client.listAll({ subscriptionId })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects header injection and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new AzureFirewallClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listAll({ subscriptionId })).rejects.toThrow("Invalid CRLF sequence");
    const insecure = new AzureFirewallClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(DEFAULT_BASE_URL).toBe("https://management.azure.com");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AzureFirewallClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId }, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(new Set(toolKeys).size).toBe(toolKeys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [firewall] }));
    const tools = createMcpTools(new AzureFirewallClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_firewalls_list_all");
    if (!tool) {
      throw new Error("azure_firewalls_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [firewall] });
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const server = createMcpServer(new AzureFirewallClient({ fetch }));
    const invalid = await server.callTool("azure_firewalls_get", { subscriptionId });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("azure_firewalls_get", {
      subscriptionId,
      resourceGroupName,
      azureFirewallName,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update and delete handlers run through the server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(firewall, 200)
    );
    const server = createMcpServer(new AzureFirewallClient({ fetch }));
    const created = await server.callTool("azure_firewalls_create_or_update", {
      subscriptionId,
      resourceGroupName,
      azureFirewallName,
      body: { location: "West US" },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("azure_firewalls_delete", {
      subscriptionId,
      resourceGroupName,
      azureFirewallName,
    });
    expect(deleted.isError).toBeUndefined();
    const payload: unknown = JSON.parse(deleted.content[0]?.text ?? "{}");
    expect(payload).toMatchObject({ status: 202 });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("list handler and unknown tools behave correctly", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new AzureFirewallClient({ fetch }));
    const listed = await server.callTool("azure_firewalls_list", { subscriptionId, resourceGroupName });
    expect(listed.isError).toBeUndefined();
    expect(server.listTools()).toHaveLength(5);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
