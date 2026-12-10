import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BatchAccount,
  type FetchLike,
  type Pool,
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

const ACCOUNT: BatchAccount = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct",
  location: "japaneast",
  name: "sampleacct",
  properties: { accountEndpoint: "sampleacct.japaneast.batch.azure.com", provisioningState: "Succeeded" },
  type: "Microsoft.Batch/batchAccounts",
};

const POOL: Pool = {
  etag: 'W/"0x8D4EDFEBFADF4AB"',
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/pools/testpool",
  name: "testpool",
  properties: { allocationState: "Steady", provisioningState: "Succeeded", vmSize: "STANDARD_D4" },
  type: "Microsoft.Batch/batchAccounts/pools",
};

const ACCOUNT_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(35);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toContain("GET /providers/Microsoft.Batch/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}/activate"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Batch/batchAccounts/read", origin: "user" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Batch/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("batchAccountGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = createClient({ fetch });
    const result = await client.batchAccountGet({
      subscriptionId: "sub id",
      resourceGroupName: "my rg",
      accountName: "sampleacct",
    });
    expect(result).toEqual(ACCOUNT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/my%20rg/providers/Microsoft.Batch/batchAccounts/sampleacct"
    );
  });

  test("batchAccountCreate issues PUT with the JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.batchAccountCreate({
      ...ACCOUNT_PARAMS,
      body: { location: "japaneast", properties: { poolAllocationMode: "BatchService" } },
    });
    expect(result.name).toBe("sampleacct");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "japaneast",
      properties: { poolAllocationMode: "BatchService" },
    });
  });

  test("locationCheckNameAvailability posts the body to the location path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const client = new OrchidClient({ fetch });
    const result = await client.locationCheckNameAvailability({
      subscriptionId: "sub",
      locationName: "japaneast",
      body: { name: "existingaccountname", type: "Microsoft.Batch/batchAccounts" },
    });
    expect(result.nameAvailable).toBe(false);
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Batch/locations/japaneast/checkNameAvailability"
    );
  });

  test("poolListByBatchAccount forwards $select and $filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [POOL] }));
    const client = new OrchidClient({ fetch });
    const result = await client.poolListByBatchAccount({
      ...ACCOUNT_PARAMS,
      maxresults: 5,
      select: "properties/allocationState",
      filter: "startswith(name, 'po')",
    });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/pools"
    );
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(url.searchParams.get("$select")).toBe("properties/allocationState");
    expect(url.searchParams.get("$filter")).toBe("startswith(name, 'po')");
  });

  test("certificateCreate sends If-Match and If-None-Match entity headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sha1-abc", properties: { format: "Pfx" } }));
    const client = new OrchidClient({ fetch });
    await client.certificateCreate({
      ...ACCOUNT_PARAMS,
      certificateName: "sha1-abc",
      ifMatch: "*",
      ifNoneMatch: "*",
      body: { properties: { data: "AAAA", format: "Pfx" } },
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("batchAccountDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.batchAccountDelete(ACCOUNT_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POOL)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" })).resolves.toEqual(POOL);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ResourceNotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.batchAccountGet(ACCOUNT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Batch/operations")).toThrow("Unsupported protocol");
    expect(() => client.poolGet({ ...ACCOUNT_PARAMS, poolName: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection in the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "a\r\nX-Evil: 1" });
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
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(35);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toContain("GET /providers/Microsoft.Batch/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/stopResize"
    );
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Batch/batchAccounts/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const found = tools.find((entry) => entry.name === "operations_list");
    if (!found) {
      throw new Error("operations_list tool missing");
    }
    const result = await found.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("batch_account_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("batch_account_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("batch_account_get", ACCOUNT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("pool_create serializes data and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("pool_create", {
      ...ACCOUNT_PARAMS,
      poolName: "testpool",
      body: { properties: { vmSize: "STANDARD_D4" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(POOL));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });

  test("batch_account_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const found = tools.find((entry) => entry.name === "batch_account_delete");
    if (!found) {
      throw new Error("batch_account_delete tool missing");
    }
    const result = await found.handler(ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
