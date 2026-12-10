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

const ws = { subscriptionId: "sub-1", resourceGroupName: "rg-1", workspaceName: "ws-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /providers/Microsoft.OperationalInsights/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}"
    );
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.OperationalInsights/workspaces/read" }] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.OperationalInsights/workspaces/read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.OperationalInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-03-20");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listKeys expands path parameters and keeps resourcegroups casing", async () => {
    const { fetch, calls } = mockFetch(() => json({ primarySharedKey: "p", secondarySharedKey: "s" }));
    const client = createClient({ fetch });
    const keys = await client.listKeys(ws);
    expect(keys.primarySharedKey).toBe("p");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.OperationalInsights/workspaces/ws-1/listKeys"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeNull();
  });

  test("getPurgeStatus uses the resourceGroups casing from the spec", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "completed" }));
    const client = new OrchidClient({ fetch });
    const status = await client.getPurgeStatus({ ...ws, purgeId: "purge-1" });
    expect(status.status).toBe("completed");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.OperationalInsights/workspaces/ws-1/operations/purge-1"
    );
  });

  test("purge sends the JSON body with table and filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operationId: "op-1" }, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.purge(ws, {
      table: "Heartbeat",
      filters: [{ column: "Computer", operator: "==", value: "machine-1" }],
    });
    expect(result.operationId).toBe("op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      table: "Heartbeat",
      filters: [{ column: "Computer", operator: "==", value: "machine-1" }],
    });
  });

  test("createOrUpdateSavedSearch PUTs the saved search body", async () => {
    const body = {
      eTag: "tag-1",
      properties: { category: "cat", displayName: "Display", query: "* | measure Count()", version: 2 },
    };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch });
    const saved = await client.createOrUpdateSavedSearch({ ...ws, savedSearchId: "s-1" }, body);
    expect(saved.properties.displayName).toBe("Display");
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/workspaces/ws-1/savedSearches/s-1")).toBe(true);
  });

  test("deleteGateway and deleteSavedSearch resolve on 200 with empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteGateway({ ...ws, gatewayId: "g-1" })).resolves.toBeUndefined();
    await expect(client.deleteSavedSearch({ ...ws, savedSearchId: "s-1" })).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listStorageInsights(ws)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSchema(ws).catch((err: unknown) => err);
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
    await expect(client.regenerateSharedKey(ws)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLinkTargets("sub-1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and never leaves the base origin", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.OperationalInsights/operations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const escaped = httpsClient.buildUrl("//evil.test/steal");
    expect(escaped.origin).toBe("https://management.azure.com");
    expect(escaped.host).toBe("management.azure.com");
  });

  test("rejects missing path parameters before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listKeys({ ...ws, subscriptionId: "" })).rejects.toThrow("Missing path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("workspaces_list_keys handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workspaces_list_keys", { ...ws, resourceGroupName: "bad group!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workspaces_list_keys", ws);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("workspaces_purge handler forwards the purge body", async () => {
    const { fetch, calls } = mockFetch(() => json({ operationId: "op-42" }, 202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workspaces_purge", {
      ...ws,
      table: "Heartbeat",
      filters: [{ column: "Computer", operator: "==", value: "machine-1" }],
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"operationId\":\"op-42\"}");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      table: "Heartbeat",
      filters: [{ column: "Computer", operator: "==", value: "machine-1" }],
    });
  });

  test("storage_insights_create_or_update maps flat input onto the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AzTestSI1110" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("storage_insights_create_or_update", {
      ...ws,
      storageInsightName: "AzTestSI1110",
      storageAccountId: "/subscriptions/sub-1/storageAccounts/sa",
      storageAccountKey: "key",
      containers: ["wad-iis-logfiles"],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: {
        containers: ["wad-iis-logfiles"],
        storageAccount: { id: "/subscriptions/sub-1/storageAccounts/sa", key: "key" },
      },
    });
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-03-20-swagger");
  });
});
