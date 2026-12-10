import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AzureFirewall,
  type AzureFirewallListResult,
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

const FIREWALL: AzureFirewall = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/azureFirewalls/azurefirewall",
  location: "West US",
  name: "azurefirewall",
  tags: { key1: "value1" },
  type: "Microsoft.Network/azureFirewalls",
  properties: { provisioningState: "Succeeded", ipConfigurations: [] },
};

const LIST_RESULT: AzureFirewallListResult = {
  value: [FIREWALL],
  nextLink: undefined,
};

const NAMED_PATH =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/azureFirewalls/fw";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("azureFirewallsListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.azureFirewallsListAll({ subscriptionId: "subid" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/azureFirewalls");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("azureFirewallsList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.azureFirewallsList({ subscriptionId: "sub", resourceGroupName: "rg one" });
    expect(result).toEqual(LIST_RESULT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Network/azureFirewalls"
    );
  });

  test("azureFirewallsGet uses GET on the named path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(FIREWALL));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.azureFirewallsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      azureFirewallName: "fw",
    });
    expect(result).toEqual(FIREWALL);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(NAMED_PATH);
  });

  test("azureFirewallsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(FIREWALL, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.azureFirewallsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      azureFirewallName: "fw",
      body: { location: "West US", properties: {} },
    });
    expect(result.name).toBe("azurefirewall");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "West US", properties: {} }));
  });

  test("azureFirewallsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.azureFirewallsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      azureFirewallName: "fw",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("azureFirewallsListAllPaged follows nextLink", async () => {
    const nextLink = "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/azureFirewalls?page=2";
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [FIREWALL] })
        : json({ value: [], nextLink })
    );
    const client = new OrchidClient({ fetch });
    const items = await client.azureFirewallsListAllPaged({ subscriptionId: "subid" });
    expect(items).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FIREWALL)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.azureFirewallsGet({ subscriptionId: "s", resourceGroupName: "rg", azureFirewallName: "fw" })
    ).resolves.toEqual(FIREWALL);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .azureFirewallsListAll({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.azureFirewallsListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.azureFirewallsListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/azureFirewalls")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.azureFirewallsList({ subscriptionId: "", resourceGroupName: "rg" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(client.azureFirewallsListAll({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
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
      client.azureFirewallsListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("azure_firewalls_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_firewalls_list_all");
    if (!tool) {
      throw new Error("azure_firewalls_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("azure_firewalls_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("azure_firewalls_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("azure_firewalls_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      azureFirewallName: "fw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("azure_firewalls_create_or_update serializes the firewall body", async () => {
    const { fetch, calls } = mockFetch(() => json(FIREWALL));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("azure_firewalls_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      azureFirewallName: "fw",
      body: { location: "West US", properties: { provisioningState: "Succeeded" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(FIREWALL));
    expect(calls[0]?.method).toBe("PUT");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.location).toBe("West US");
  });

  test("azure_firewalls_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_firewalls_delete");
    if (!tool) {
      throw new Error("azure_firewalls_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      azureFirewallName: "fw",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("azure_firewalls_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch }));
    const ok = await server.callTool("azure_firewalls_list", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
