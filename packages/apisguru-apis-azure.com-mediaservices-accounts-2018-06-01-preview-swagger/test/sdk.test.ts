import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "contoso";
const ACCOUNT = "contososports";
const ACCOUNT_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaservices/${ACCOUNT}`;

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.Media/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}"
    );
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.Media/mediaservices/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Media/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkNameAvailability POSTs the JSON body to the location path", async () => {
    const body = { name: ACCOUNT, type: "MediaServices" };
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, reason: "None", message: "" }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.checkNameAvailability({ locationName: "japaneast", body });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Media/locations/japaneast/checkNameAvailability`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("subscription and resource group listings address the expected paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listMediaServicesBySubscription();
    await client.listMediaServicesByResourceGroup({ resourceGroupName: RG });
    await client.getMediaServiceBySubscription(ACCOUNT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Media/mediaservices`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaservices`
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Media/mediaservices/${ACCOUNT}`
    );
  });

  test("account CRUD helpers use GET, PUT, PATCH and DELETE on the same path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 200 })
        : json({ id: ACCOUNT_ROOT, name: ACCOUNT, properties: { mediaServiceId: "abc" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const path = { resourceGroupName: RG, accountName: ACCOUNT };
    const fetched = await client.getMediaService(path);
    expect(fetched.name).toBe(ACCOUNT);
    await client.createOrUpdateMediaService(path, { location: "South Central US" });
    await client.updateMediaService(path, { tags: { key1: "value1" } });
    await expect(client.deleteMediaService(path)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(ACCOUNT_ROOT);
    }
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "South Central US" });
  });

  test("syncStorageKeys posts the storage account id", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.syncStorageKeys(
      { resourceGroupName: RG, accountName: ACCOUNT },
      { id: "/subscriptions/x/resourceGroups/contoso/providers/Microsoft.Storage/storageAccounts/contoso" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_ROOT}/syncStorageKeys`);
    expect(JSON.parse(calls[0]?.body ?? "{}").id).toContain("Microsoft.Storage/storageAccounts");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Media/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listMediaServicesBySubscription()).toThrow("subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("mediaservices_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "mediaservices_get");
    if (!tool) {
      throw new Error("mediaservices_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, accountName: ACCOUNT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: ACCOUNT }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNT_ROOT);
  });

  test("mediaservices_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("mediaservices_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("mediaservices_create_or_update", {
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: { location: "South Central US", properties: { storageAccounts: [{ type: "Primary" }] } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("mediaservices_delete and syncStorageKeys handlers succeed", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const deleted = await server.callTool("mediaservices_delete", { resourceGroupName: RG, accountName: ACCOUNT });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");
    const synced = await server.callTool("mediaservices_sync_storage_keys", {
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: { id: "/subscriptions/x/resourceGroups/contoso/providers/Microsoft.Storage/storageAccounts/contoso" },
    });
    expect(synced.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
