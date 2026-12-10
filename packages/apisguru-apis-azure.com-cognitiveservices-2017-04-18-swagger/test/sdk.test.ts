import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CognitiveServicesAccount,
  type CognitiveServicesAccountListResult,
  type FetchLike,
  type OperationEntityListResult,
  type ResourceSkusResult,
  type UsagesResult,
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

const ACCOUNT: CognitiveServicesAccount = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.CognitiveServices/accounts/face",
  kind: "Face",
  location: "westus",
  name: "face",
  properties: { endpoint: "https://westus.api.cognitive.microsoft.com/face/v1.0", provisioningState: "Succeeded" },
  sku: { name: "S0", tier: "Standard" },
  type: "Microsoft.CognitiveServices/accounts",
};

const OPS: OperationEntityListResult = {
  value: [{ name: "Microsoft.CognitiveServices/accounts/read", display: { provider: "Microsoft Cognitive Services" } }],
};

const GROUP_LIST: CognitiveServicesAccountListResult = { nextLink: "next", value: [ACCOUNT] };

const SKUS: ResourceSkusResult = { value: [{ name: "S0", tier: "Standard", kind: "Face" }] };

const USAGES: UsagesResult = {
  value: [{ currentValue: 3, limit: 30000, name: { value: "Face.Transactions" }, unit: "Count" }],
};

const ACCOUNT_PREFIX = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.CognitiveServices/accounts/face";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.CognitiveServices/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/checkDomainAvailability",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/locations/{location}/checkSkuAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/skus",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/listKeys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/regenerateKey",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/skus",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/usages",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CognitiveServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-04-18");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsList interpolates and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = createClient({ fetch });
    const result = await client.accountsList({ subscriptionId: "sub id" });
    expect(result).toEqual(GROUP_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.CognitiveServices/accounts");
    expect(url.searchParams.get("api-version")).toBe("2017-04-18");
  });

  test("checkDomainAvailability posts the JSON body", async () => {
    const payload = {
      isSubdomainAvailable: true,
      subdomainName: "orchid",
      type: "Microsoft.CognitiveServices/accounts",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.checkDomainAvailability({
      subscriptionId: "sub",
      body: { subdomainName: "orchid", type: "Microsoft.CognitiveServices/accounts" },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      subdomainName: "orchid",
      type: "Microsoft.CognitiveServices/accounts",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.CognitiveServices/checkDomainAvailability"
    );
  });

  test("checkSkuAvailability targets the location path", async () => {
    const payload = { value: [{ kind: "Face", skuAvailable: true, skuName: "S0" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.checkSkuAvailability({
      subscriptionId: "sub",
      location: "westus",
      body: { kind: "Face", skus: ["S0"], type: "Microsoft.CognitiveServices/accounts" },
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.CognitiveServices/locations/westus/checkSkuAvailability"
    );
    expect(calls[0]?.method).toBe("POST");
  });

  test("resourceSkusList and accountsListByResourceGroup use GET on their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/skus") && !url.pathname.includes("/accounts/") ? json(SKUS) : json(GROUP_LIST)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.resourceSkusList({ subscriptionId: "sub" })).toEqual(SKUS);
    expect(await client.accountsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" })).toEqual(
      GROUP_LIST
    );
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/providers/Microsoft.CognitiveServices/skus",
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.CognitiveServices/accounts",
    ]);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
  });

  test("accountsGetProperties sends the bearer token and resolves the account", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.accountsGetProperties({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "face",
    });
    expect(result).toEqual(ACCOUNT);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNT_PREFIX);
  });

  test("accountsCreate issues PUT with the account body and 201 response", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "face",
      body: { location: "westus", kind: "Face", sku: { name: "S0" } },
    });
    expect(result.name).toBe("face");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", kind: "Face", sku: { name: "S0" } });
  });

  test("accountsUpdate issues PATCH on the account path", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch });
    await client.accountsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "face",
      body: { tags: { owner: "orchid" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNT_PREFIX);
  });

  test("accountsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsDelete({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "face" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("accountsListKeys and accountsRegenerateKey post to their action paths", async () => {
    const keys = { key1: "KEY1", key2: "KEY2" };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new OrchidClient({ fetch });
    expect(
      await client.accountsListKeys({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "face" })
    ).toEqual(keys);
    expect(
      await client.accountsRegenerateKey({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        accountName: "face",
        body: { keyName: "Key2" },
      })
    ).toEqual(keys);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${ACCOUNT_PREFIX}/listKeys`,
      `${ACCOUNT_PREFIX}/regenerateKey`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "Key2" });
  });

  test("accountsListSkus and accountsGetUsages map the $filter query", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/usages") ? json(USAGES) : json(SKUS)));
    const client = new OrchidClient({ fetch });
    expect(
      await client.accountsListSkus({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "face" })
    ).toEqual(SKUS);
    expect(
      await client.accountsGetUsages({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        accountName: "face",
        filter: "name.value eq 'Face.Transactions'",
      })
    ).toEqual(USAGES);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$filter")).toBe("name.value eq 'Face.Transactions'");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.accountsGetProperties({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "face" })
    ).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400", message: "bad request" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.CognitiveServices/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.accountsGetProperties({ subscriptionId: "", resourceGroupName: "rg", accountName: "face" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(14);
    expect(keys).toContain("GET /providers/Microsoft.CognitiveServices/operations");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/usages"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPS));
  });

  test("accounts_get_properties validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("accounts_get_properties", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("accounts_get_properties", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "face",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("accounts_create passes the nested account body through", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("accounts_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "face",
      account: { location: "westus", sku: { name: "S0" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "S0" } });
  });

  test("accounts_get_usages forwards the filter and unknown tools error", async () => {
    const usages = { value: [{ currentValue: 1, limit: 10, unit: "Count" }] };
    const { fetch, calls } = mockFetch(() => json(usages));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("accounts_get_usages", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "face",
      filter: "name.value eq 'Face.Transactions'",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(usages));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("name.value eq 'Face.Transactions'");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });

  test("accounts_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_delete");
    if (!tool) {
      throw new Error("accounts_delete tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "face" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
