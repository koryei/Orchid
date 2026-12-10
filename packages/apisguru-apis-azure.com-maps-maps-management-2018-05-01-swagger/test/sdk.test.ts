import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MapsManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
} from "../src/client.js";
import {
  AccountPathInput,
  CreateOrUpdateAccountInput,
  MCP_TOOLS,
  RegenerateKeysInput,
  createCreateOrUpdateAccountTool,
  createDeleteAccountTool,
  createGetAccountTool,
  createListByResourceGroupTool,
  createListBySubscriptionTool,
  createListKeysTool,
  createListOperationsTool,
  createMoveAccountsTool,
  createRegenerateKeysTool,
  createUpdateAccountTool,
  findTool,
} from "../src/mcp.js";

const SUB = "21a9967a-e8a9-4656-a70b-96ff1c4d05a0";
const RG = "myResourceGroup";
const ACCOUNT = "myMapsAccount";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function opts(fetchImpl: typeof globalThis.fetch): ClientOptions {
  return { fetch: fetchImpl, baseUrl: "https://management.azure.test", baseDelayMs: 1 };
}

const ACCOUNT_BODY = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Maps/accounts/${ACCOUNT}`,
  location: "global",
  name: ACCOUNT,
  properties: { "x-ms-client-id": "client-id" },
  sku: { name: "S0", tier: "Standard" },
  tags: { test: "true" },
  type: "Microsoft.Maps/accounts",
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 10 spec operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(10);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(10);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("maps_get_account")?.operationId).toBe("Accounts_Get");
    expect(findTool("nope")).toBeUndefined();
  });
});

describe("MapsManagementClient", () => {
  test("listOperations issues GET with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Maps/accounts/read" }] })]);
    const client = createClient(opts(mock.fetch));
    const result = await client.listOperations();

    expect(result.value?.[0]?.name).toBe("Microsoft.Maps/accounts/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.test");
    expect(url.pathname).toBe("/providers/Microsoft.Maps/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-05-01");
  });

  test("listAccountsBySubscription interpolates and encodes the subscription id", async () => {
    const mock = makeFetch([jsonResponse({ value: [ACCOUNT_BODY] })]);
    const client = new MapsManagementClient(opts(mock.fetch));
    const result = await client.listAccountsBySubscription({ subscriptionId: SUB });

    expect(result.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Maps/accounts`);
  });

  test("moveAccounts posts the request body", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient(opts(mock.fetch));
    await client.moveAccounts(
      { subscriptionId: SUB, resourceGroupName: RG },
      { targetResourceGroup: "target-rg", resourceIds: ["/subscriptions/x/accounts/y"] },
    );

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/moveResources`);
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      targetResourceGroup: "target-rg",
      resourceIds: ["/subscriptions/x/accounts/y"],
    });
    expect(call?.headers.get("Content-Type")).toBe("application/json");
  });

  test("listAccountsByResourceGroup hits the resource group scope", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient(opts(mock.fetch));
    await client.listAccountsByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Maps/accounts`,
    );
  });

  test("getAccount returns the parsed account", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY)]);
    const client = createClient(opts(mock.fetch));
    const account = await client.getAccount({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });

    expect(account.name).toBe(ACCOUNT);
    expect(account.sku?.tier).toBe("Standard");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateAccount issues PUT with the create parameters", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY)]);
    const client = createClient(opts(mock.fetch));
    const account = await client.createOrUpdateAccount(
      { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT },
      { location: "global", sku: { name: "S0" } },
    );

    expect(account.location).toBe("global");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ location: "global", sku: { name: "S0" } });
  });

  test("updateAccount issues PATCH with the update parameters", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY)]);
    const client = createClient(opts(mock.fetch));
    await client.updateAccount(
      { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT },
      { tags: { specialTag: "true" } },
    );

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ tags: { specialTag: "true" } });
  });

  test("deleteAccount resolves true on a 204 response", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient(opts(mock.fetch));
    const deleted = await client.deleteAccount({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });

    expect(deleted).toBe(true);
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Maps/accounts/${ACCOUNT}`,
    );
  });

  test("listKeys posts to the listKeys action", async () => {
    const mock = makeFetch([jsonResponse({ primaryKey: "p", secondaryKey: "s" })]);
    const client = createClient(opts(mock.fetch));
    const keys = await client.listKeys({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });

    expect(keys.primaryKey).toBe("p");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Maps/accounts/${ACCOUNT}/listKeys`,
    );
  });

  test("regenerateKeys posts the key type", async () => {
    const mock = makeFetch([jsonResponse({ primaryKey: "new", secondaryKey: "s" })]);
    const client = createClient(opts(mock.fetch));
    const keys = await client.regenerateKeys(
      { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT },
      { keyType: "primary" },
    );

    expect(keys.primaryKey).toBe("new");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ keyType: "primary" });
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ code: "throttled" }, 429, { "Retry-After": "0" }),
      jsonResponse(ACCOUNT_BODY),
    ]);
    const client = createClient(opts(mock.fetch));
    const account = await client.getAccount({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });

    expect(account.name).toBe(ACCOUNT);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ code: "unavailable" }, 503),
      jsonResponse({ code: "unavailable" }, 503),
      jsonResponse(ACCOUNT_BODY),
    ]);
    const client = createClient({ ...opts(mock.fetch), maxRetries: 2 });
    const account = await client.getAccount({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });

    expect(account.sku?.name).toBe("S0");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: "NotFound", message: "missing" }, 404)]);
    const client = createClient(opts(mock.fetch));

    const failed = client.getAccount({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });
    await expect(failed).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient(opts(mock.fetch));

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects empty path parameters before issuing a request", () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY)]);
    const client = createClient(opts(mock.fetch));

    expect(() => client.getAccount({ subscriptionId: "", resourceGroupName: RG, accountName: ACCOUNT })).toThrow(
      "Path parameter must be a non-empty string",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("attaches a bearer token from the token provider", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY)]);
    const client = createClient({ ...opts(mock.fetch), tokenProvider: () => "token-value" });
    await client.getAccount({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("rejects a token containing CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY)]);
    const client = createClient({ ...opts(mock.fetch), tokenProvider: () => "bad\r\nInjected: 1" });

    await expect(
      client.getAccount({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT }),
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP tool handlers", () => {
  test("maps_list_operations handler calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tool = createListOperationsTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.[0]?.name).toBe("op");
    expect(mock.calls.length).toBe(1);
  });

  test("maps_list_accounts_by_subscription handler forwards the subscription id", async () => {
    const mock = makeFetch([jsonResponse({ value: [ACCOUNT_BODY] })]);
    const tool = createListBySubscriptionTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({ subscriptionId: SUB });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain(SUB);
  });

  test("maps_move_accounts handler builds the move body", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createMoveAccountsTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      targetResourceGroup: "target",
      resourceIds: ["/subscriptions/x/accounts/y"],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      targetResourceGroup: "target",
      resourceIds: ["/subscriptions/x/accounts/y"],
    });
  });

  test("maps_list_accounts_by_resource_group handler scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tool = createListByResourceGroupTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain(`/resourceGroups/${RG}/`);
  });

  test("maps_delete_account handler deletes the account", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tool = createDeleteAccountTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(await tool.handler(parsed.data)).toBe(true);
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("maps_get_account handler returns the account", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY)]);
    const tool = createGetAccountTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const account = await tool.handler(parsed.data);
    expect(account.name).toBe(ACCOUNT);
  });

  test("maps_update_account handler patches sku and tags", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY)]);
    const tool = createUpdateAccountTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      sku: { name: "S1" },
      tags: { env: "dev" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ sku: { name: "S1" }, tags: { env: "dev" } });
  });

  test("maps_create_or_update_account handler puts the account", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT_BODY, 201)]);
    const tool = createCreateOrUpdateAccountTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      location: "global",
      sku: { name: "S0" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ location: "global", sku: { name: "S0" } });
  });

  test("maps_list_keys handler returns keys", async () => {
    const mock = makeFetch([jsonResponse({ primaryKey: "p", secondaryKey: "s" })]);
    const tool = createListKeysTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const keys = await tool.handler(parsed.data);
    expect(keys.secondaryKey).toBe("s");
  });

  test("maps_regenerate_keys handler posts the requested key type", async () => {
    const mock = makeFetch([jsonResponse({ primaryKey: "new" })]);
    const tool = createRegenerateKeysTool(opts(mock.fetch));
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      keyType: "secondary",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ keyType: "secondary" });
  });
});

describe("schema validation", () => {
  test("account path schema rejects an empty account name", () => {
    expect(AccountPathInput.safeParse({ subscriptionId: SUB, resourceGroupName: RG, accountName: "" }).success).toBe(
      false,
    );
  });

  test("account path schema rejects unknown properties", () => {
    expect(
      AccountPathInput.safeParse({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT, extra: 1 }).success,
    ).toBe(false);
  });

  test("create schema requires location and sku", () => {
    expect(
      CreateOrUpdateAccountInput.safeParse({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT }).success,
    ).toBe(false);
  });

  test("regenerate keys schema only accepts primary or secondary", () => {
    const base = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };
    expect(RegenerateKeysInput.safeParse({ ...base, keyType: "primary" }).success).toBe(true);
    expect(RegenerateKeysInput.safeParse({ ...base, keyType: "tertiary" }).success).toBe(false);
  });
});
