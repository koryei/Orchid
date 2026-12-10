import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BatchAccount,
  type BatchAccountKeys,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const ACCOUNT: BatchAccount = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct",
  location: "japaneast",
  name: "sampleacct",
  type: "Microsoft.Batch/batchAccounts",
  properties: {
    provisioningState: "Succeeded",
    accountEndpoint: "sampleacct.japaneast.batch.azure.com",
  },
};

const KEYS: BatchAccountKeys = { accountName: "sampleacct", primary: "AAAA==", secondary: "BBBB==" };

const ACCOUNT_PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  accountName: "sampleacct",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(21);
    expect(keys).toContain("GET /providers/Microsoft.Batch/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}/activate"
    );
    expect(new Set(keys).size).toBe(21);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Batch/register/action" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Batch/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("batchAccountList interpolates and encodes the subscription id", async () => {
    const payload = { value: [ACCOUNT] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.batchAccountList({ subscriptionId: "sub id" });
    expect(result.value?.[0]?.name).toBe("sampleacct");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Batch/batchAccounts");
    expect(url.searchParams.get("api-version")).toBe("2017-05-01");
  });

  test("locationCheckNameAvailability posts the JSON body", async () => {
    const payload = { nameAvailable: false, reason: "AlreadyExists", message: "in use" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.locationCheckNameAvailability(
      { subscriptionId: "subid", locationName: "japaneast" },
      { name: "existingaccountname", type: "Microsoft.Batch/batchAccounts" }
    );
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "existingaccountname",
      type: "Microsoft.Batch/batchAccounts",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Batch/locations/japaneast/checkNameAvailability"
    );
  });

  test("locationGetQuotas and listByResourceGroup target distinct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountQuota: 1, value: [] }));
    const client = new OrchidClient({ fetch });
    const quotas = await client.locationGetQuotas({
      subscriptionId: "subid",
      locationName: "japaneast",
    });
    expect(quotas.accountQuota).toBe(1);
    await client.batchAccountListByResourceGroup({ subscriptionId: "subid", resourceGroupName: "rg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Batch/locations/japaneast/quotas"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts"
    );
  });

  test("batchAccountGet sends the bearer token and returns the account", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.batchAccountGet(ACCOUNT_PARAMS);
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct"
    );
  });

  test("batchAccountCreate, update and delete use PUT, PATCH and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch });
    await client.batchAccountCreate(ACCOUNT_PARAMS, { location: "japaneast" });
    await client.batchAccountUpdate(ACCOUNT_PARAMS, { tags: { env: "test" } });
    const deleted = await client.batchAccountDelete(ACCOUNT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "japaneast" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("application operations cover list, get, create, update and delete", async () => {
    const app = { id: "app1", displayName: "App one", packages: [] };
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "GET") {
        return url.pathname.endsWith("/applications") ? json({ value: [app] }) : json(app);
      }
      return init?.method === "PUT" ? json(app) : new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    const appParams = { ...ACCOUNT_PARAMS, applicationId: "app1" };
    const listed = await client.applicationList({ ...ACCOUNT_PARAMS, maxresults: 10 });
    expect(listed.value?.[0]?.displayName).toBe("App one");
    await client.applicationGet(appParams);
    await client.applicationCreate(appParams, { displayName: "App one" });
    await client.applicationUpdate(appParams, { defaultVersion: "1.0" });
    await client.applicationDelete(appParams);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxresults")).toBe("10");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/applications/app1"
    );
  });

  test("application package operations include activate with a body", async () => {
    const pkg = { id: "app1", version: "1.0", state: "active", format: "zip" };
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET" || init?.method === "PUT"
        ? json(pkg, init?.method === "PUT" ? 201 : 200)
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const pkgParams = { ...ACCOUNT_PARAMS, applicationId: "app1", version: "1.0" };
    const fetched = await client.applicationPackageGet(pkgParams);
    expect(fetched.state).toBe("active");
    await client.applicationPackageCreate(pkgParams);
    await client.applicationPackageActivate(pkgParams, { format: "zip" });
    await client.applicationPackageDelete(pkgParams);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "POST", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/versions/1.0/activate")).toBe(true);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ format: "zip" });
  });

  test("key operations: listKeys, regenerateKeys and syncAutoStorageKeys", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const keys = await client.batchAccountGetKeys(ACCOUNT_PARAMS);
    expect(keys.primary).toBe("AAAA==");
    await client.batchAccountRegenerateKey(ACCOUNT_PARAMS, { keyName: "Secondary" });
    await client.batchAccountSynchronizeAutoStorageKeys(ACCOUNT_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listKeys")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/regenerateKeys")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/syncAutoStorageKeys")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "Secondary" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.batchAccountGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and empty path parameters", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Batch/operations")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient().batchAccountGet({ ...ACCOUNT_PARAMS, accountName: "" })
    ).toThrow("Missing required path parameter");
    expect(new OrchidClient().buildUrl("/providers/Microsoft.Batch/operations").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain("GET /providers/Microsoft.Batch/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/listKeys"
    );
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("batch_account_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "batch_account_get");
    if (!tool) {
      throw new Error("batch_account_get tool missing");
    }
    const result = await tool.handler(ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("location_check_name_availability", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("batch_account_get", ACCOUNT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("returns serialized data and errors on unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ accountQuota: 3 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("location_get_quotas", {
      subscriptionId: "subid",
      locationName: "japaneast",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ accountQuota: 3 }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });

  test("batch_account_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "batch_account_delete");
    if (!tool) {
      throw new Error("batch_account_delete tool missing");
    }
    const result = await tool.handler(ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("batch_account_create handler sends the composed request body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "batch_account_create");
    if (!tool) {
      throw new Error("batch_account_create tool missing");
    }
    const result = await tool.handler({
      ...ACCOUNT_PARAMS,
      location: "japaneast",
      tags: { env: "test" },
      poolAllocationMode: "BatchService",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "japaneast",
      tags: { env: "test" },
      properties: { poolAllocationMode: "BatchService" },
    });
  });
});
