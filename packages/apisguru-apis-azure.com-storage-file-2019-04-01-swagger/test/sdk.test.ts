import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FileServiceItems,
  type FileShare,
  type FileShareItems,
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

const SHARE: FileShare = {
  etag: '"0x8D592D74CC20EBA"',
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto/fileServices/default/shares/share1",
  name: "share1",
  properties: { lastModifiedTime: "2019-05-26T05:06:14Z", shareQuota: 1024 },
  type: "Microsoft.Storage/storageAccounts/fileServices/shares",
};

const SHARE_LIST: FileShareItems = {
  nextLink: "https://management.azure.com/next",
  value: [{ name: "share1", properties: { shareQuota: 1024 } }],
};

const SERVICE_LIST: FileServiceItems = {
  value: [{ name: "default", properties: { cors: { corsRules: [] } } }],
};

const ACCOUNT = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sto" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(8);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/{FileServicesName}"
    );
    expect(new Set(keys).size).toBe(8);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fileServicesList hits the account fileServices path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.fileServicesList(ACCOUNT);
    expect(result).toEqual(SERVICE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto/fileServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fileSharesList forwards paging and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE_LIST));
    const client = createClient({ fetch });
    const result = await client.fileSharesList({
      ...ACCOUNT,
      skipToken: "/sto/share5103",
      maxPageSize: "2",
      filter: "share",
      apiVersion: "2019-04-01",
    });
    expect(result).toEqual(SHARE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto/fileServices/default/shares"
    );
    expect(url.searchParams.get("$skipToken")).toBe("/sto/share5103");
    expect(url.searchParams.get("$maxpagesize")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("share");
  });

  test("fileSharesGet encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.fileSharesGet({ ...ACCOUNT, shareName: "share 1" });
    expect(result).toEqual(SHARE);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname.endsWith("/shares/share%201")).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("fileSharesCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE, 201));
    const client = new OrchidClient({ fetch });
    const body: FileShare = { properties: { shareQuota: 1024 } };
    const result = await client.fileSharesCreate({ ...ACCOUNT, shareName: "share1" }, body);
    expect(result.name).toBe("share1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("fileSharesUpdate issues PATCH and fileSharesDelete tolerates an empty 204 body", async () => {
    const patch = mockFetch(() => json(SHARE));
    const patchClient = new OrchidClient({ fetch: patch.fetch });
    await patchClient.fileSharesUpdate(
      { ...ACCOUNT, shareName: "share1" },
      { properties: { metadata: { type: "image" } } }
    );
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const delClient = new OrchidClient({ fetch: del.fetch });
    const result = await delClient.fileSharesDelete({ ...ACCOUNT, shareName: "share1" });
    expect(result).toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("fileServicesGetServiceProperties and SetServiceProperties use the FileServicesName path", async () => {
    const properties = { name: "default", properties: { cors: { corsRules: [] } } };
    const { fetch, calls } = mockFetch(() => json(properties));
    const client = new OrchidClient({ fetch });
    const got = await client.fileServicesGetServiceProperties({ ...ACCOUNT, fileServicesName: "default" });
    expect(got).toEqual(properties);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/fileServices/default")).toBe(true);

    const put = mockFetch(() => json(properties));
    const putClient = new OrchidClient({ fetch: put.fetch });
    await putClient.fileServicesSetServiceProperties(
      { ...ACCOUNT, fileServicesName: "default" },
      { properties: { cors: { corsRules: [] } } }
    );
    expect(put.calls[0]?.method).toBe("PUT");
    expect(put.calls[0]?.body).toBe(JSON.stringify({ properties: { cors: { corsRules: [] } } }));
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SHARE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fileSharesGet({ ...ACCOUNT, shareName: "share1" })).resolves.toEqual(SHARE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServerBusy" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fileServicesList(ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServerBusy" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ShareNotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.fileSharesGet({ ...ACCOUNT, shareName: "share1" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fileServicesList(ACCOUNT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF header injection and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/fileServices")).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() => https.fileServicesList({ ...ACCOUNT, accountName: "" })).toThrow(
      "Missing required path parameter"
    );
    const inject = new OrchidClient({ headers: { "x-test": "a\r\nb" } });
    return expect(inject.fileServicesList(ACCOUNT)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.fileServicesList(ACCOUNT, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("file_services_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SERVICE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "file_services_list");
    if (!tool) {
      throw new Error("file_services_list tool missing");
    }
    const result = await tool.handler(ACCOUNT);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE_LIST));
  });

  test("file_shares_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("file_shares_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("file_shares_get", { ...ACCOUNT, shareName: "share1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("file_shares_create passes the nested body through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("file_shares_create", {
      ...ACCOUNT,
      shareName: "share1",
      body: { properties: { shareQuota: 100 } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SHARE));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { shareQuota: 100 } });
  });

  test("file_shares_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("file_shares_delete", { ...ACCOUNT, shareName: "share1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
