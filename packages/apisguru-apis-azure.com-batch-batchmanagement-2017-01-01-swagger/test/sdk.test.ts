import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Application,
  type BatchAccount,
  type BatchAccountKeys,
  type BatchAccountListResult,
  type BatchLocationQuota,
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

const ACCOUNT_PATH = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct";

const ACCOUNT: BatchAccount = {
  id: ACCOUNT_PATH,
  location: "japaneast",
  name: "sampleacct",
  properties: { accountEndpoint: "sampleacct.japaneast.batch.azure.com", provisioningState: "Succeeded" },
  type: "Microsoft.Batch/batchAccounts",
};

const ACCOUNT_LIST: BatchAccountListResult = { value: [ACCOUNT], nextLink: "https://next" };

const KEYS: BatchAccountKeys = { primary: "primary-key", secondary: "secondary-key" };

const QUOTA: BatchLocationQuota = { accountQuota: 3 };

const APPLICATION: Application = { id: "app1", displayName: "My App", allowUpdates: true };

describe("SDK endpoint manifest", () => {
  test("covers all 19 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}/activate"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("batchAccountList hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.batchAccountList({ subscriptionId: "sub" });
    expect(result).toEqual(ACCOUNT_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Batch/batchAccounts");
    expect(url.searchParams.get("api-version")).toBe("2017-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("locationGetQuotas interpolates the location segment", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = createClient({ fetch });
    const result = await client.locationGetQuotas({ subscriptionId: "sub", locationName: "japaneast" });
    expect(result).toEqual(QUOTA);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Batch/locations/japaneast/quotas"
    );
  });

  test("batchAccountListByResourceGroup returns the list envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.batchAccountListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(result.value?.[0]?.name).toBe("sampleacct");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts"
    );
  });

  test("batchAccountGet and batchAccountCreate use GET and PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const params = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" };
    await client.batchAccountGet(params);
    await client.batchAccountCreate(params, { location: "japaneast", tags: { env: "test" } });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "japaneast", tags: { env: "test" } });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(ACCOUNT_PATH);
  });

  test("batchAccountUpdate and batchAccountDelete issue PATCH and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(ACCOUNT)
        : new Response(null, { status: 202, headers: { Location: "https://management.azure.com/op/1" } })
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" };
    const updated = await client.batchAccountUpdate(params, { tags: { a: "b" } });
    const deleted = await client.batchAccountDelete(params);
    expect(updated.name).toBe("sampleacct");
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("key operations POST listKeys, regenerateKeys and syncAutoStorageKeys", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(KEYS)
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" };
    expect(await client.batchAccountGetKeys(params)).toEqual(KEYS);
    expect(await client.batchAccountRegenerateKey(params, { keyName: "Primary" })).toEqual(KEYS);
    expect(await client.batchAccountSynchronizeAutoStorageKeys(params)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/listKeys`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/regenerateKeys`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/syncAutoStorageKeys`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "Primary" });
  });

  test("application operations cover list, get, create, update and delete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [APPLICATION] });
      if (call === 2) return json(APPLICATION);
      if (call === 3) return json(APPLICATION, 201);
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" };
    const app = { ...base, applicationId: "app1" };
    const listed = await client.applicationList({ ...base, maxresults: 5 });
    expect(listed.value?.[0]?.id).toBe("app1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxresults")).toBe("5");
    expect(await client.applicationGet(app)).toEqual(APPLICATION);
    expect(await client.applicationCreate(app, { displayName: "My App" })).toEqual(APPLICATION);
    expect(await client.applicationUpdate(app, { defaultVersion: "1.0" })).toBeUndefined();
    expect(await client.applicationDelete(app)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/applications/app1`);
  });

  test("application package operations cover get, create, delete and activate", async () => {
    const pkg = { id: "app1", version: "1.0", state: "active" as const };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json(pkg);
      if (call === 2) return json(pkg, 201);
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sampleacct",
      applicationId: "app1",
      version: "1.0",
    };
    expect(await client.applicationPackageGet(params)).toEqual(pkg);
    expect(await client.applicationPackageCreate(params)).toEqual(pkg);
    expect(await client.applicationPackageDelete(params)).toBeUndefined();
    expect(await client.applicationPackageActivate(params, { format: "zip" })).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE", "POST"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/applications/app1/versions/1.0/activate`);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ format: "zip" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.batchAccountGet({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" })
    ).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.batchAccountList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.batchAccountList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.batchAccountList({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, missing path parameters and CRLF headers", async () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/subscriptions/sub/providers/Microsoft.Batch/batchAccounts")).toThrow(
      "Unsupported protocol"
    );
    const plain = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      plain.batchAccountGet({ subscriptionId: "", resourceGroupName: "rg", accountName: "sampleacct" })
    ).rejects.toThrow("Missing required path parameter");
    const crlf = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(crlf.batchAccountList({ subscriptionId: "sub" })).rejects.toThrow("CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.batchAccountList({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("batch_account_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "batch_account_get");
    if (!tool) {
      throw new Error("batch_account_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sampleacct",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNT_PATH);
  });

  test("batch_account_create forwards body fields and validates enums", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "batch_account_create");
    if (!tool) {
      throw new Error("batch_account_create tool missing");
    }
    const invalid = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sampleacct",
      location: "japaneast",
      poolAllocationMode: "NotAMode",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sampleacct",
      location: "japaneast",
      poolAllocationMode: "BatchService",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "japaneast",
      properties: { poolAllocationMode: "BatchService" },
    });
  });

  test("batch_account_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("batch_account_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("batch_account_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sampleacct",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("application_package_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_package_delete");
    if (!tool) {
      throw new Error("application_package_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sampleacct",
      applicationId: "app1",
      version: "1.0",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
    expect(server.name).toBe("apisguru-apis-azure.com-batch-batchmanagement-2017-01-01-swagger");
  });
});
