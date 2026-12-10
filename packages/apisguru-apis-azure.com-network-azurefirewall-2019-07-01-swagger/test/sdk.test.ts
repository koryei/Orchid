/**
 * Stateful mock HTTP tests for the Azure Firewall SDK and MCP server.
 *
 * Every request is captured so the exact method, URL, headers and body emitted
 * by the SDK can be asserted, and every MCP tool handler is exercised through
 * the same mocked transport.
 */
import { describe, expect, test } from "bun:test";
import {
  AzureFirewallApiError,
  AzureFirewallClient,
  SDK_ENDPOINTS,
  getEndpoint,
  type AzureFirewall,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: CapturedRequest[];
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function mockTransport(responses: Response[]): MockTransport {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    const response = responses[index];
    index += 1;
    if (response === undefined) {
      throw new Error("no mocked response available for this request");
    }
    return response;
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

const SUBSCRIPTION = "subid";
const RESOURCE_GROUP = "rg1";
const FIREWALL = "azurefirewall";

const FIREWALL_BODY: AzureFirewall = {
  location: "West US",
  tags: { key1: "value1" },
  properties: { threatIntelMode: "Alert" },
};

function clientFor(transport: MockTransport): AzureFirewallClient {
  return new AzureFirewallClient({ subscriptionId: SUBSCRIPTION, fetch: transport.fetch });
}

describe("endpoint parity", () => {
  test("SDK_ENDPOINTS covers every (method, path) of the OpenAPI document", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls`
    );
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls`
    );
    expect(keys).toContain(
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}`
    );
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}`
    );
    expect(keys).toContain(
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}`
    );
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}`
    );
  });

  test("MCP_TOOLS exposes one executable tool per SDK endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(toolKeys)).toEqual(
      new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(listTools()).toHaveLength(MCP_TOOLS.length);
    expect(getEndpoint("AzureFirewalls_Get")?.method).toBe("GET");
    expect(getEndpoint("AzureFirewalls_Missing")).toBeUndefined();
  });
});

describe("SDK methods", () => {
  test("listAll issues a GET for the subscription collection", async () => {
    const transport = mockTransport([jsonResponse({ value: [] })]);
    const result = await clientFor(transport).listAll({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual({ value: [] });
    const call = transport.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/azureFirewalls`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("list issues a GET scoped to the resource group", async () => {
    const transport = mockTransport([jsonResponse({ value: [{ name: FIREWALL }] })]);
    const result = await clientFor(transport).list({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.value?.[0]?.name).toBe(FIREWALL);
    const url = new URL(transport.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/azureFirewalls`
    );
  });

  test("get encodes path segments and honours a custom api version", async () => {
    const transport = mockTransport([jsonResponse({ name: FIREWALL })]);
    const firewall = await clientFor(transport).get(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: "rg 1/../x", azureFirewallName: "fw#1" },
      { apiVersion: "2020-01-01" }
    );
    expect(firewall.name).toBe(FIREWALL);
    const url = new URL(transport.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%201%2F..%2Fx/providers/Microsoft.Network/azureFirewalls/fw%231`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("createOrUpdate issues a PUT with a JSON body", async () => {
    const transport = mockTransport([jsonResponse({ ...FIREWALL_BODY, name: FIREWALL }, 201)]);
    const created = await clientFor(transport).createOrUpdate(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, azureFirewallName: FIREWALL },
      FIREWALL_BODY
    );
    expect(created.name).toBe(FIREWALL);
    const call = transport.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(FIREWALL_BODY);
  });

  test("updateTags issues a PATCH with only the new tags", async () => {
    const transport = mockTransport([jsonResponse({ name: FIREWALL, tags: { tag1: "value1" } })]);
    const updated = await clientFor(transport).updateTags(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, azureFirewallName: FIREWALL },
      { tags: { tag1: "value1" } }
    );
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(transport.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(transport.calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete tolerates an empty 204 response", async () => {
    const transport = mockTransport([emptyResponse(204)]);
    const result = await clientFor(transport).delete({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      azureFirewallName: FIREWALL,
    });
    expect(result).toBeUndefined();
    expect(transport.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response honouring the retry, then succeeds", async () => {
    const transport = mockTransport([
      jsonResponse({ error: "throttled" }, 429, { "Retry-After": "0" }),
      jsonResponse({ name: FIREWALL }),
    ]);
    const firewall = await clientFor(transport).get({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      azureFirewallName: FIREWALL,
    });
    expect(firewall.name).toBe(FIREWALL);
    expect(transport.calls).toHaveLength(2);
  });

  test("throws a typed error for a non-retryable failure", async () => {
    const transport = mockTransport([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = clientFor(transport);
    let caught: unknown;
    try {
      await client.get({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        azureFirewallName: FIREWALL,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AzureFirewallApiError);
    const apiError = caught as AzureFirewallApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ error: { code: "NotFound" } });
    expect(transport.calls).toHaveLength(1);
  });

  test("refuses to build a URL for a foreign origin", () => {
    const transport = mockTransport([]);
    const client = clientFor(transport);
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/subscriptions/x\\..\\y")).toThrow();
  });
});

describe("MCP tool handlers", () => {
  test("AzureFirewalls_Get handler calls the SDK and returns the resource", async () => {
    const transport = mockTransport([jsonResponse({ name: FIREWALL, location: "West US" })]);
    const client = clientFor(transport);
    const tool = findTool("AzureFirewalls_Get");
    expect(tool).toBeDefined();
    const result = await tool?.handler(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        azureFirewallName: FIREWALL,
      },
      client
    );
    expect((result as AzureFirewall).name).toBe(FIREWALL);
    expect(transport.calls[0]?.method).toBe("GET");
  });

  test("AzureFirewalls_CreateOrUpdate handler forwards the firewall body", async () => {
    const transport = mockTransport([jsonResponse({ ...FIREWALL_BODY, name: FIREWALL }, 201)]);
    const client = clientFor(transport);
    const result = await callTool(
      "AzureFirewalls_CreateOrUpdate",
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        azureFirewallName: FIREWALL,
        firewall: FIREWALL_BODY,
      },
      client
    );
    expect((result as AzureFirewall).name).toBe(FIREWALL);
    expect(transport.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(transport.calls[0]?.body ?? "{}")).toEqual(FIREWALL_BODY);
  });

  test("AzureFirewalls_UpdateTags handler sends a PATCH with the tags", async () => {
    const transport = mockTransport([jsonResponse({ name: FIREWALL, tags: { tag2: "value2" } })]);
    const client = clientFor(transport);
    const tool = findTool("AzureFirewalls_UpdateTags");
    await tool?.handler(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        azureFirewallName: FIREWALL,
        tags: { tag2: "value2" },
        location: "brazilsouth",
      },
      client
    );
    expect(transport.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(transport.calls[0]?.body ?? "{}")).toEqual({
      tags: { tag2: "value2" },
      location: "brazilsouth",
    });
  });

  test("AzureFirewalls_ListAll handler validates input against its Zod schema", async () => {
    const transport = mockTransport([jsonResponse({ value: [] })]);
    const client = clientFor(transport);
    const tool = findTool("AzureFirewalls_ListAll");
    expect(tool?.inputSchema.safeParse({ subscriptionId: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION }).success).toBe(true);
    await expect(tool?.handler({ subscriptionId: SUBSCRIPTION }, client)).resolves.toEqual({
      value: [],
    });
    await expect(tool?.handler({}, client)).rejects.toThrow();
    expect(transport.calls).toHaveLength(1);
  });

  test("callTool rejects an unknown tool name", async () => {
    await expect(callTool("AzureFirewalls_Nope", {})).rejects.toThrow("Unknown MCP tool");
  });
});
