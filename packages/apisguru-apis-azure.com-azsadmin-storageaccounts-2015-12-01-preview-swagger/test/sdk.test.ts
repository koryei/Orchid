import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccount,
  type StorageAccountList,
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

const ACCOUNTS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/storageaccounts";
const ACCOUNT_TEMPLATE = `${ACCOUNTS_TEMPLATE}/{accountId}`;

const ACCOUNTS_PATH =
  "/subscriptions/sub-1/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms/farm-1/storageaccounts";
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/account-1`;

const EXPECTED_KEYS = [
  `GET ${ACCOUNTS_TEMPLATE}`,
  `GET ${ACCOUNT_TEMPLATE}`,
  `POST ${ACCOUNT_TEMPLATE}`,
];

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.local",
  farmId: "farm-1",
};

const ACCOUNT: StorageAccount = {
  id: `${ACCOUNT_PATH}`,
  location: "local",
  name: "account-1",
  properties: {
    accountId: "account-1",
    accountStatus: "Active",
    accountType: "Standard_LRS",
    acquisitionOperationCount: 0,
    creationTime: "2018-01-17T02:10:27.41",
    currentOperation: "None",
    permissions: "Full",
    primaryEndpoints: { blob: "https://adminkvlclproddata004.blob.local.azurestack.external/" },
    primaryLocation: "local",
    provisioningState: "Succeeded",
    statusOfPrimary: "Available",
    tenantResourceGroupName: "system.local.adminkeyvault",
    tenantStorageAccountName: "adminkvlclproddata004",
    tenantSubscriptionId: "sub-1",
    tenantViewId: "/subscriptions/sub-1/resourcegroups/system.local/providers/Microsoft.Storage/storageaccounts/adminkvlclproddata004",
    wacInternalState: "Active",
  },
  type: "Microsoft.Storage.Admin/storageaccounts",
};

const ACCOUNT_LIST: StorageAccountList = { value: [ACCOUNT] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual(
      EXPECTED_KEYS
    );
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "StorageAccounts_List",
      "StorageAccounts_Get",
      "StorageAccounts_Undelete",
    ]);
  });
});

describe("OrchidClient", () => {
  test("storageAccountsList hits the collection path with summary and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.storageAccountsList({
      subscriptionId: "sub-1",
      resourceGroupName: "System.local",
      farmId: "farm-1",
      summary: false,
    });
    expect(result).toEqual(ACCOUNT_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(ACCOUNTS_PATH);
    expect(url.searchParams.get("summary")).toBe("false");
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageAccountsGet encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.storageAccountsGet({
      subscriptionId: "sub 1",
      resourceGroupName: "System.local",
      farmId: "farm/1",
      accountId: "account/1",
      apiVersion: "2015-12-01-preview",
    });
    expect(result).toEqual(ACCOUNT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms/farm%2F1/storageaccounts/account%2F1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
  });

  test("storageAccountsUndelete POSTs to the account path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    expect(await client.storageAccountsUndelete({ ...SCOPE, accountId: "account-1" })).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNT_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.storageAccountsGet({ ...SCOPE, accountId: "account-1" })
    ).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .storageAccountsGet({ ...SCOPE, accountId: "account-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "storage account not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .storageAccountsGet({ ...SCOPE, accountId: "account-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "storage account not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, missing path parameters and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.storageAccountsGet({ ...SCOPE, accountId: "account-1" })
    ).rejects.toThrow("Malformed JSON response");
    expect(() => client.storageAccountsGet({ ...SCOPE, accountId: "" })).toThrow(
      "Missing required path parameter"
    );
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl(ACCOUNTS_PATH)).toThrow("Unsupported protocol");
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

  test("storage_accounts_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_get");
    if (!tool) {
      throw new Error("storage_accounts_get tool missing");
    }
    const result = await tool.handler({ ...SCOPE, accountId: "account-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNT_PATH);
  });

  test("storage_accounts_list handler forwards summary and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("storage_accounts_list", { ...SCOPE, summary: true });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("summary")).toBe("true");
    const invalid = await server.callTool("storage_accounts_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });

  test("storage_accounts_undelete reports HTTP failures and unknown tools", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("storage_accounts_undelete", {
      ...SCOPE,
      accountId: "account-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    expect(server.listTools()).toHaveLength(3);
    expect(server.listTools()[0]?.name).toBe("storage_accounts_list");
  });
});
