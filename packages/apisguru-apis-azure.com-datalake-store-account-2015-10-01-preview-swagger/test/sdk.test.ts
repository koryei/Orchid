import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.DataLakeStore/accounts/contosodatalake",
  location: "East US 2",
  name: "contosodatalake",
  properties: { endpoint: "contosodatalake.azuredatalakestore.net", state: "active" },
  type: "Microsoft.DataLakeStore/accounts",
};

const firewallRule = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.DataLakeStore/accounts/contosodatalake/firewallRules/rule1",
  name: "rule1",
  properties: { endIpAddress: "10.0.0.10", startIpAddress: "10.0.0.1" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/enableKeyVault",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{name}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{name}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAccounts targets the subscription collection with api-version and OData options", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 1, value: [account] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listAccounts({ top: 5, count: true, filter: "name eq 'contosodatalake'" });
    expect(result.value?.[0]?.name).toBe("contosodatalake");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.DataLakeStore/accounts");
    expect(url.searchParams.get("api-version")).toBe("2015-10-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("name eq 'contosodatalake'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAccountsByResourceGroup encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.listAccountsByResourceGroup("my group");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/my%20group/providers/Microsoft.DataLakeStore/accounts"
    );
    const built = client.buildUrl("/subscriptions/subid/providers/Microsoft.DataLakeStore/accounts");
    expect(built.origin).toBe("https://management.azure.com");
  });

  test("getAccount sends the bearer token and returns the account", async () => {
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-123" });
    const result = await client.getAccount("rg", "contosodatalake");
    expect(result.properties?.state).toBe("active");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.DataLakeStore/accounts/contosodatalake"
    );
  });

  test("createAccount PUTs a JSON body and updateAccount PATCHes", async () => {
    const { fetch, calls } = mockFetch(() => json(account, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.createAccount("rg", "contosodatalake", { location: "East US 2", tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "East US 2", tags: { env: "test" } });
    await client.updateAccount("rg", "contosodatalake", { properties: { defaultGroup: "grp" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { defaultGroup: "grp" } });
  });

  test("deleteAccount resolves void on 204 and raises ApiError on 404", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json({ code: "NotFound" }, 404)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.deleteAccount("rg", "acc")).resolves.toBeUndefined();
    const error = await client.deleteAccount("rg", "acc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("enableKeyVault POSTs to the enableKeyVault path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.enableKeyVault("rg", "acc")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/enableKeyVault")).toBe(true);
  });

  test("firewall rule CRUD hits the nested firewallRules paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json(firewallRule);
      }
      return url.pathname.endsWith("/firewallRules") ? json({ value: [firewallRule] }) : json(firewallRule);
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const listed = await client.listFirewallRules("rg", "acc");
    expect(listed.value?.[0]?.name).toBe("rule1");
    const got = await client.getFirewallRule("rg", "acc", "rule1");
    expect(got.properties?.startIpAddress).toBe("10.0.0.1");
    const created = await client.createOrUpdateFirewallRule("rg", "acc", "rule1", {
      properties: { startIpAddress: "10.0.0.1", endIpAddress: "10.0.0.10" },
    });
    expect(created.name).toBe("rule1");
    await expect(client.deleteFirewallRule("rg", "acc", "rule1")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.DataLakeStore/accounts/acc/firewallRules/rule1"
    );
  });

  test("requires a subscription id", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listAccounts()).rejects.toThrow("subscriptionId is required");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccounts()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccounts().catch((err: unknown) => err);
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
    await expect(client.listAccounts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listAccounts({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DataLakeStore/accounts")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, subscriptionId: "subid", headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listAccounts()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects dot-segment path components", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.getAccount("rg", "..")).rejects.toThrow("Invalid path segment");
    await expect(client.getAccount("rg", "")).rejects.toThrow("Invalid path segment");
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

  test("account_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [account] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "account_list");
    if (!tool) {
      throw new Error("account_list tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("contosodatalake");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("account_create forwards the body via PUT and account_update via PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(account, 200));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const created = await server.callTool("account_create", {
      resourceGroupName: "rg",
      name: "contosodatalake",
      body: { location: "East US 2", properties: { encryptionState: "Enabled" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US 2",
      properties: { encryptionState: "Enabled" },
    });
    const updated = await server.callTool("account_update", {
      resourceGroupName: "rg",
      name: "contosodatalake",
      body: { tags: { env: "test" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("account_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("account_get", { resourceGroupName: "rg", accountName: "acc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("wires firewall rule tools to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json(firewallRule);
      }
      return url.pathname.endsWith("/firewallRules") ? json({ value: [] }) : json(firewallRule);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const listed = await server.callTool("account_list_firewall_rules", {
      resourceGroupName: "rg",
      accountName: "acc",
    });
    expect(listed.isError).toBeUndefined();
    const got = await server.callTool("account_get_firewall_rule", {
      resourceGroupName: "rg",
      accountName: "acc",
      firewallRuleName: "rule1",
    });
    expect(got.isError).toBeUndefined();
    const created = await server.callTool("account_create_or_update_firewall_rule", {
      resourceGroupName: "rg",
      accountName: "acc",
      name: "rule1",
      body: { properties: { startIpAddress: "10.0.0.1", endIpAddress: "10.0.0.10" } },
    });
    expect(created.isError).toBeUndefined();
    const removed = await server.callTool("account_delete_firewall_rule", {
      resourceGroupName: "rg",
      accountName: "acc",
      firewallRuleName: "rule1",
    });
    expect(removed.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("delete, enableKeyVault and list-by-resource-group tools execute", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/enableKeyVault")) {
        return new Response(null, { status: 200 });
      }
      if (url.pathname.endsWith("/accounts")) {
        return json({ value: [account] });
      }
      return json(account);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const byGroup = await server.callTool("account_list_by_resource_group", { resourceGroupName: "rg" });
    expect(byGroup.isError).toBeUndefined();
    const got = await server.callTool("account_get", { resourceGroupName: "rg", accountName: "acc" });
    expect(got.isError).toBeUndefined();
    const vault = await server.callTool("account_enable_key_vault", {
      resourceGroupName: "rg",
      accountName: "acc",
    });
    expect(vault.content[0]?.text).toBe("{\"enabled\":true}");
    const deleted = await server.callTool("account_delete", { resourceGroupName: "rg", accountName: "acc" });
    expect(deleted.content[0]?.text).toBe("{\"deleted\":true}");
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "POST", "DELETE"]);
  });

  test("unknown tool and listTools are handled", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
