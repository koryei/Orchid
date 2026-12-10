import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccount,
  type StorageAccountListResult,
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

const SUB_TPL = "/subscriptions/{subscriptionId}";
const PROVIDER_TPL = `${SUB_TPL}/providers/Microsoft.Storage`;
const ACCOUNTS_TPL = `${SUB_TPL}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT_TPL = `${ACCOUNTS_TPL}/{accountName}`;

const RG = "rg-1";
const ACCOUNT_NAME = "acct1";
const RG_ACCOUNTS_PATH = `/subscriptions/sub-1/resourceGroups/${RG}/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT_PATH = `${RG_ACCOUNTS_PATH}/${ACCOUNT_NAME}`;

const EXPECTED_KEYS = [
  `POST ${PROVIDER_TPL}/checkNameAvailability`,
  `GET ${PROVIDER_TPL}/storageAccounts`,
  `GET ${PROVIDER_TPL}/usages`,
  `GET ${ACCOUNTS_TPL}`,
  `DELETE ${ACCOUNT_TPL}`,
  `GET ${ACCOUNT_TPL}`,
  `PATCH ${ACCOUNT_TPL}`,
  `PUT ${ACCOUNT_TPL}`,
  `POST ${ACCOUNT_TPL}/listKeys`,
  `POST ${ACCOUNT_TPL}/regenerateKey`,
];

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: RG, accountName: ACCOUNT_NAME };

const ACCOUNT_FIXTURE: StorageAccount = {
  id: ACCOUNT_PATH,
  location: "westus",
  name: ACCOUNT_NAME,
  properties: {
    accountType: "Standard_LRS",
    creationTime: "2024-01-01T00:00:00Z",
    primaryEndpoints: { blob: "https://acct1.blob.core.windows.net/" },
    provisioningState: "Succeeded",
    statusOfPrimary: "Available",
  },
  tags: { env: "test" },
  type: "Microsoft.Storage/storageAccounts",
};

const ACCOUNT_LIST: StorageAccountListResult = { value: [ACCOUNT_FIXTURE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual(
      EXPECTED_KEYS
    );
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "StorageAccounts_CheckNameAvailability",
      "StorageAccounts_List",
      "Usage_List",
      "StorageAccounts_ListByResourceGroup",
      "StorageAccounts_Delete",
      "StorageAccounts_GetProperties",
      "StorageAccounts_Update",
      "StorageAccounts_Create",
      "StorageAccounts_ListKeys",
      "StorageAccounts_RegenerateKey",
    ]);
  });
});

describe("OrchidClient", () => {
  test("storageAccountsList hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.storageAccountsList({ subscriptionId: "sub-1" });
    expect(result).toEqual(ACCOUNT_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Storage/storageAccounts");
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("usageList and checkNameAvailability target provider paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/usages")
        ? json({
            value: [{ currentValue: 1, limit: 10, name: { value: "StorageAccounts" }, unit: "Count" }],
          })
        : json({ nameAvailable: false, reason: "AlreadyExists", message: "taken" })
    );
    const client = new OrchidClient({ fetch });
    const usages = await client.usageList({ subscriptionId: "sub-1" });
    expect(usages.value?.[0]?.unit).toBe("Count");
    const check = await client.checkNameAvailability({
      subscriptionId: "sub-1",
      body: { name: "acct1", type: "Microsoft.Storage/storageAccounts" },
    });
    expect(check.nameAvailable).toBe(false);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Storage/usages"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Storage/checkNameAvailability"
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      name: "acct1",
      type: "Microsoft.Storage/storageAccounts",
    });
  });

  test("storageAccountsGetProperties encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_FIXTURE));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.storageAccountsGetProperties({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/1",
      accountName: "acct 1",
    });
    expect(result).toEqual(ACCOUNT_FIXTURE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2F1/providers/Microsoft.Storage/storageAccounts/acct%201"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("storageAccountsUpdate PATCHes and storageAccountsCreate PUTs JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_FIXTURE));
    const client = new OrchidClient({ fetch });
    await client.storageAccountsUpdate({
      ...SCOPE,
      body: { location: "westus", properties: { accountType: "Standard_GRS" } },
    });
    await client.storageAccountsCreate({
      ...SCOPE,
      body: { location: "westus", properties: { accountType: "Standard_LRS" } },
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { accountType: "Standard_GRS" },
    });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { accountType: "Standard_LRS" },
    });
  });

  test("storageAccountsListKeys and storageAccountsRegenerateKey POST to their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ key1: "k1", key2: "k2" }));
    const client = new OrchidClient({ fetch });
    expect(await client.storageAccountsListKeys(SCOPE)).toEqual({ key1: "k1", key2: "k2" });
    expect(
      await client.storageAccountsRegenerateKey({ ...SCOPE, body: { keyName: "key2" } })
    ).toEqual({ key1: "k1", key2: "k2" });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/listKeys`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/regenerateKey`);
    expect(calls[0]?.body).toBeUndefined();
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key2" });
  });

  test("storageAccountsDelete and listByResourceGroup use the resource group scope", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(ACCOUNT_NAME) ? new Response(null, { status: 204 }) : json(ACCOUNT_LIST)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.storageAccountsListByResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: RG,
    });
    expect(list).toEqual(ACCOUNT_LIST);
    await client.storageAccountsDelete(SCOPE);
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RG_ACCOUNTS_PATH);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(ACCOUNT_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT_FIXTURE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.storageAccountsGetProperties(SCOPE)).resolves.toEqual(ACCOUNT_FIXTURE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.storageAccountsGetProperties(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "account not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.storageAccountsGetProperties(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "account not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, missing path parameters, CRLF headers and bad protocols", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.storageAccountsGetProperties(SCOPE)).rejects.toThrow(
      "Malformed JSON response"
    );
    expect(() => client.storageAccountsGetProperties({ ...SCOPE, accountName: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.storageAccountsGetProperties(SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl("/subscriptions/sub-1/providers/Microsoft.Storage/usages")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("storage_accounts_get_properties handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_FIXTURE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_get_properties");
    if (!tool) {
      throw new Error("storage_accounts_get_properties tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT_FIXTURE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNT_PATH);
  });

  test("storage_accounts_create handler forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_FIXTURE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("storage_accounts_create", {
      ...SCOPE,
      body: { location: "westus", properties: { accountType: "Standard_LRS" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { accountType: "Standard_LRS" },
    });
  });

  test("storage_accounts_delete handler returns a null payload on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("storage_accounts_delete", SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("storage_accounts_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const badAccount = await server.callTool("storage_accounts_list_keys", {
      subscriptionId: "sub-1",
      resourceGroupName: RG,
      accountName: "A",
    });
    expect(badAccount.isError).toBe(true);
    const failure = await server.callTool("storage_accounts_list", { subscriptionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools, serializes results and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(ACCOUNT_LIST)).fetch })
    );
    const ok = await server.callTool("storage_accounts_list_by_resource_group", {
      subscriptionId: "sub-1",
      resourceGroupName: RG,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT_LIST));
    expect(server.listTools()).toHaveLength(10);
    expect(server.listTools()[0]?.name).toBe("storage_accounts_check_name_availability");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
