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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const account = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount9",
  location: "East US 2",
  name: "myAutomationAccount9",
  properties: { sku: { name: "Free" }, state: "Ok" },
  type: "Microsoft.Automation/AutomationAccounts",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Automation/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Automation/automationAccounts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/listKeys",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/statistics",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/usages",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Automation/automationAccounts/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.Automation/automationAccounts/read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Automation/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAutomationAccounts encodes the subscription path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [account], nextLink: null }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const result = await client.listAutomationAccounts();
    expect(result.value?.[0]?.name).toBe("myAutomationAccount9");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Automation/automationAccounts");
  });

  test("listAutomationAccountsByResourceGroup targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.listAutomationAccountsByResourceGroup("rg");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts"
    );
    const built = client.buildUrl("/subscriptions/subid/providers/Microsoft.Automation/automationAccounts");
    expect(built.origin).toBe("https://management.azure.com");
  });

  test("getAutomationAccount sends the bearer token and returns the account", async () => {
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-123" });
    const result = await client.getAutomationAccount("rg", "myAutomationAccount9");
    expect(result.name).toBe("myAutomationAccount9");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount9"
    );
  });

  test("createOrUpdateAutomationAccount PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(account, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.createOrUpdateAutomationAccount("rg", "myAutomationAccount9", {
      location: "East US 2",
      properties: { sku: { name: "Free" } },
    });
    expect(result.name).toBe("myAutomationAccount9");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US 2",
      properties: { sku: { name: "Free" } },
    });
  });

  test("updateAutomationAccount PATCHes and deleteAutomationAccount resolves void on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(account) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const updated = await client.updateAutomationAccount("rg", "acc", { tags: { env: "test" } });
    expect(updated.name).toBe("myAutomationAccount9");
    await expect(client.deleteAutomationAccount("rg", "acc")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("listKeysByAutomationAccount POSTs and listUsagesByAutomationAccount GETs", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listKeys")
        ? json({ keys: [{ KeyName: "Primary", Permissions: "Full", Value: "masked" }] })
        : json({ value: [{ currentValue: 0, limit: 500, unit: "Minute" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const keys = await client.listKeysByAutomationAccount("rg", "acc");
    expect(keys.keys?.[0]?.KeyName).toBe("Primary");
    const usages = await client.listUsagesByAutomationAccount("rg", "acc");
    expect(usages.value?.[0]?.limit).toBe(500);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/usages")).toBe(true);
  });

  test("listStatisticsByAutomationAccount forwards the $filter query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ counterProperty: "New", counterValue: 0 }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listStatisticsByAutomationAccount("rg", "acc", { filter: "counterProperty eq 'New'" });
    expect(result.value?.[0]?.counterProperty).toBe("New");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("counterProperty eq 'New'");
    expect(url.pathname.endsWith("/statistics")).toBe(true);
  });

  test("requires a subscription id", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listAutomationAccounts()).rejects.toThrow("subscriptionId is required");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAutomationAccounts()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Automation/operations")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, subscriptionId: "subid", headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects dot-segment path components", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.getAutomationAccount("rg", "..")).rejects.toThrow("Invalid path segment");
    await expect(client.getAutomationAccount("rg", "")).rejects.toThrow("Invalid path segment");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("automation_account_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [account] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "automation_account_list");
    if (!tool) {
      throw new Error("automation_account_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("myAutomationAccount9");
  });

  test("automation_account_create_or_update forwards the sku body", async () => {
    const { fetch, calls } = mockFetch(() => json(account, 200));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("automation_account_create_or_update", {
      resourceGroupName: "rg",
      automationAccountName: "myAutomationAccount9",
      location: "East US 2",
      properties: { sku: { name: "Basic" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US 2",
      properties: { sku: { name: "Basic" } },
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("automation_account_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("automation_account_get", {
      resourceGroupName: "rg",
      automationAccountName: "acc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listKeys and statistics tools are wired to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listKeys") ? json({ keys: [] }) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const keys = await server.callTool("keys_list_by_automation_account", {
      resourceGroupName: "rg",
      automationAccountName: "acc",
    });
    expect(keys.isError).toBeUndefined();
    const stats = await server.callTool("statistics_list_by_automation_account", {
      resourceGroupName: "rg",
      automationAccountName: "acc",
      filter: "counterProperty eq 'New'",
    });
    expect(stats.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["POST", "GET"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$filter")).toBe("counterProperty eq 'New'");
  });

  test("delete and usages tools execute against the account path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/usages") ? json({ value: [] }) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const deleted = await server.callTool("automation_account_delete", {
      resourceGroupName: "rg",
      automationAccountName: "acc",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":true}");
    const usages = await server.callTool("usages_list_by_automation_account", {
      resourceGroupName: "rg",
      automationAccountName: "acc",
    });
    expect(usages.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "GET"]);
  });

  test("operations tool and unknown tool handling", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ops = await server.callTool("operations_list", {});
    expect(ops.isError).toBeUndefined();
    expect(ops.content[0]?.text).toBe("{\"value\":[]}");
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
