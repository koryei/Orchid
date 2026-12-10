import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BatchAccount,
  type BatchAccountKeys,
  type Certificate,
  type FetchLike,
  type OperationListResult,
  type Pool,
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

const ACCOUNT: BatchAccount = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct",
  location: "japaneast",
  name: "sampleacct",
  type: "Microsoft.Batch/batchAccounts",
  properties: { accountEndpoint: "sampleacct.japaneast.batch.azure.com", provisioningState: "Succeeded" },
};

const KEYS: BatchAccountKeys = { accountName: "sampleacct", primary: "AAAA==", secondary: "BBBB==" };

const POOL: Pool = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/pools/testpool",
  name: "testpool",
  type: "Microsoft.Batch/batchAccounts/pools",
  properties: { vmSize: "STANDARD_D4", provisioningState: "Succeeded", allocationState: "Steady" },
};

const CERTIFICATE: Certificate = {
  name: "SHA1-abc",
  type: "Microsoft.Batch/batchAccounts/certificates",
  properties: { format: "Pfx", provisioningState: "Succeeded", thumbprint: "abc" },
};

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg", accountName: "sampleacct" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(34);
    expect(new Set(keys).size).toBe(34);
    expect(keys).toContain("GET /providers/Microsoft.Batch/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/stopResize"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload: OperationListResult = { value: [{ name: "Microsoft.Batch/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Batch/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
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
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.batchAccountCreate(SCOPE, {
      location: "japaneast",
      properties: { poolAllocationMode: "BatchService" },
    });
    expect(result).toEqual(ACCOUNT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "japaneast",
      properties: { poolAllocationMode: "BatchService" },
    });
  });

  test("poolListByBatchAccount forwards maxresults, $select and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [POOL] }));
    const client = new OrchidClient({ fetch });
    const result = await client.poolListByBatchAccount({
      ...SCOPE,
      maxresults: 5,
      select: "properties/vmSize",
      filter: "startswith(name, 'po')",
    });
    expect(result.value).toEqual([POOL]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(url.searchParams.get("$select")).toBe("properties/vmSize");
    expect(url.searchParams.get("$filter")).toBe("startswith(name, 'po')");
  });

  test("certificateCreate sends the conditional headers and body", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateCreate(
      { ...SCOPE, certificateName: "SHA1-abc", ifMatch: "*", ifNoneMatch: "*" },
      { properties: { data: "base64" } }
    );
    expect(result).toEqual(CERTIFICATE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { data: "base64" } });
  });

  test("batchAccountDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.batchAccountDelete(SCOPE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(KEYS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.batchAccountGetKeys(SCOPE)).resolves.toEqual(KEYS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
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
    await expect(client.poolGet({ ...SCOPE, poolName: "testpool" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/providers/Microsoft.Batch/operations")).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() =>
      https.batchAccountGet({ subscriptionId: "", resourceGroupName: "rg", accountName: "acct" })
    ).toThrow("Missing required path parameter");
    expect(https.buildUrl("/providers/Microsoft.Batch/operations").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("rejects CRLF sequences injected through headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(34);
    expect(new Set(keys).size).toBe(34);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload: OperationListResult = { value: [{ name: "Microsoft.Batch/register/action" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("pool_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("pool_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("pool_get", { ...SCOPE, poolName: "testpool" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("batch_account_create forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("batch_account_create", {
      ...SCOPE,
      location: "japaneast",
      body: { tags: { env: "test" }, properties: { poolAllocationMode: "BatchService" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "japaneast",
      tags: { env: "test" },
      properties: { poolAllocationMode: "BatchService" },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(34);
  });

  test("batch_account_regenerate_key handler posts the key name", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "batch_account_regenerate_key");
    if (!tool) {
      throw new Error("batch_account_regenerate_key tool missing");
    }
    const result = await tool.handler({ ...SCOPE, keyName: "Primary" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(KEYS));
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyName: "Primary" });
  });
});
