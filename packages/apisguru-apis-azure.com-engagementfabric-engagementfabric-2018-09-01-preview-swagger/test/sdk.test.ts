import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EngagementFabricClient,
  SDK_ENDPOINTS,
  createClient,
  type Account,
  type Channel,
  type FetchLike,
  type KeyDescriptionList,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ACCOUNT: Account = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EngagementFabric/Accounts/acme",
  location: "WestUS",
  name: "acme",
  sku: { name: "B1", tier: "Basic" },
  type: "Microsoft.EngagementFabric/Accounts",
};

const CHANNEL: Channel = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EngagementFabric/Accounts/acme/Channels/directline",
  name: "directline",
  properties: { channelFunctions: ["MockFunction1"], channelType: "MockChannel" },
  type: "Microsoft.EngagementFabric/Accounts/Channels",
};

const ACCOUNT_SCOPE = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  accountName: "acme",
} as const;

const CHANNEL_SCOPE = { ...ACCOUNT_SCOPE, channelName: "directline" } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(16);
    expect(keys).toContain("GET /providers/Microsoft.EngagementFabric/operations");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/Accounts");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/skus");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels/{channelName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/listKeys"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/checkNameAvailability"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("EngagementFabricClient", () => {
  test("operationsList hits the operations path with api-version and Accept header", async () => {
    const payload = { value: [{ name: "Microsoft.EngagementFabric/Accounts/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new EngagementFabricClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.EngagementFabric/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = createClient({ fetch });
    const result = await client.accountsGet({ subscriptionId: "sub id", resourceGroupName: "rg", accountName: "acme" });
    expect(result).toEqual(ACCOUNT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.EngagementFabric/Accounts/acme"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
  });

  test("accountsCreateOrUpdate issues PUT with a JSON body and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new EngagementFabricClient({ fetch, accessToken: "token-value" });
    const result = await client.accountsCreateOrUpdate({
      ...ACCOUNT_SCOPE,
      body: { location: "WestUS", sku: { name: "B1" } },
    });
    expect(result).toEqual(ACCOUNT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "WestUS", sku: { name: "B1" } });
  });

  test("accountsUpdate issues PATCH and channelsCreateOrUpdate issues PUT on the channel path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ACCOUNT) : json(CHANNEL)
    );
    const client = new EngagementFabricClient({ fetch });
    await client.accountsUpdate({ ...ACCOUNT_SCOPE, body: { tags: { env: "test" } } });
    await client.channelsCreateOrUpdate({
      ...CHANNEL_SCOPE,
      body: { properties: { channelType: "MockChannel" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EngagementFabric/Accounts/acme/Channels/directline"
    );
  });

  test("accountsDelete and channelsDelete tolerate empty 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new EngagementFabricClient({ fetch });
    await expect(client.accountsDelete(ACCOUNT_SCOPE)).resolves.toBeUndefined();
    await expect(client.channelsDelete(CHANNEL_SCOPE)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("listKeys and regenerateKey POST without a body when none is documented", async () => {
    const keys: KeyDescriptionList = { value: [{ name: "Full", rank: "PrimaryKey", value: "secret" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(keys) : json({ name: "Full", rank: "SecondaryKey" })
    );
    const client = new EngagementFabricClient({ fetch });
    const listed = await client.accountsListKeys(ACCOUNT_SCOPE);
    expect(listed).toEqual(keys);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    const regenerated = await client.accountsRegenerateKey({
      ...ACCOUNT_SCOPE,
      body: { name: "Full", rank: "SecondaryKey" },
    });
    expect(regenerated.rank).toBe("SecondaryKey");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "Full", rank: "SecondaryKey" });
  });

  test("checkNameAvailability posts the parameter body to the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const client = new EngagementFabricClient({ fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      body: { name: "acme", type: "Microsoft.EngagementFabric/Accounts" },
    });
    expect(result.reason).toBe("AlreadyExists");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EngagementFabric/checkNameAvailability"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new EngagementFabricClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.accountsGet(ACCOUNT_SCOPE)).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new EngagementFabricClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new EngagementFabricClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new EngagementFabricClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing and unsafe path parameters and unsupported protocols", () => {
    const client = new EngagementFabricClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.EngagementFabric/operations")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new EngagementFabricClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.accountsGet({ subscriptionId: "", resourceGroupName: "rg", accountName: "acme" })
    ).toThrow("Missing required path parameter");
    expect(() =>
      httpClient.accountsGet({ subscriptionId: "sub", resourceGroupName: "../etc", accountName: "acme" })
    ).toThrow("Unsafe path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new EngagementFabricClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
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
    const payload = { value: [{ name: "Microsoft.EngagementFabric/Accounts/write" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new EngagementFabricClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("accounts_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new EngagementFabricClient({ fetch }));
    const invalid = await server.callTool("accounts_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("accounts_get", ACCOUNT_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("channels_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new EngagementFabricClient({ fetch: mockFetch(() => json(CHANNEL)).fetch })
    );
    const ok = await server.callTool("channels_get", CHANNEL_SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CHANNEL));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });

  test("accounts_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new EngagementFabricClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_delete");
    if (!tool) {
      throw new Error("accounts_delete tool missing");
    }
    const result = await tool.handler(ACCOUNT_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("check_name_availability rejects a body that violates the strict schema", async () => {
    const server = createMcpServer(new EngagementFabricClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("check_name_availability", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      body: { name: "acme" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
