import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FileShare,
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

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "res9290",
  accountName: "sto1590",
};

const SHARE_SCOPE = { ...SCOPE, shareName: "share1634" };

const BASE =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/{FileServicesName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listFileServices hits the fileServices path with api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "default", properties: { cors: { corsRules: [] } } }] })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listFileServices(SCOPE);
    expect(result.value?.[0]?.name).toBe("default");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/fileServices?api-version=2019-06-01`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("listShares forwards $maxpagesize and $filter query params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nextLink: "https://next", value: [{ name: "share1644" }] })
    );
    const client = createClient({ fetch });
    const result = await client.listShares({ ...SCOPE, maxpagesize: "2", filter: "share" });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/fileServices/default/shares"
    );
    expect(url.searchParams.get("$maxpagesize")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("share");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("getShare returns the decoded share resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "share1634", properties: { shareQuota: 1024 } })
    );
    const client = new OrchidClient({ fetch });
    const share = await client.getShare(SHARE_SCOPE);
    expect(share.properties?.shareQuota).toBe(1024);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/fileServices/default/shares/share1634?api-version=2019-06-01`);
  });

  test("createShare sends the JSON body with PUT", async () => {
    const body: FileShare = { properties: { shareQuota: 512 } };
    const { fetch, calls } = mockFetch(() => json({ name: "share6185" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createShare(SHARE_SCOPE, body);
    expect(created.name).toBe("share6185");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateShare uses PATCH and returns the updated share", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "share6185", properties: { metadata: { type: "image" } } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateShare(SHARE_SCOPE, { properties: { metadata: { type: "image" } } });
    expect(updated.properties?.metadata).toEqual({ type: "image" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteShare resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteShare(SHARE_SCOPE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getFileServiceProperties and setFileServiceProperties use the named service path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default", sku: { name: "Standard_GRS" } }));
    const client = new OrchidClient({ fetch });
    const scope = { ...SCOPE, FileServicesName: "default" };
    const got = await client.getFileServiceProperties(scope);
    expect(got.sku?.name).toBe("Standard_GRS");
    const set = await client.setFileServiceProperties(scope, { properties: { cors: { corsRules: [] } } });
    expect(set.name).toBe("default");
    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT"]);
    expect(calls[1]?.url).toBe(`${BASE}/fileServices/default?api-version=2019-06-01`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listFileServices(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listShares(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getShare(SHARE_SCOPE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listFileServices(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getShare(SHARE_SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/fileServices")).toThrow("Unsupported protocol");
  });

  test("requires a subscriptionId", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listFileServices({ resourceGroupName: "rg", accountName: "acct" })
    ).rejects.toThrow("subscriptionId is required");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("file_shares_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "share1644" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "file_shares_list");
    if (!tool) {
      throw new Error("file_shares_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"share1644"}]}');
  });

  test("file_shares_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("file_shares_get", { ...SHARE_SCOPE, shareName: "ab" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("file_shares_get", SHARE_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("file_shares_create and file_shares_delete handlers execute", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: "share6185" }, 201)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("file_shares_create", {
      ...SHARE_SCOPE,
      body: { properties: { shareQuota: 512 } },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("file_shares_delete", SHARE_SCOPE);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PUT", "DELETE"]);
  });

  test("file service property handlers round-trip through the server", async () => {
    const { fetch } = mockFetch(() => json({ name: "default", properties: { cors: { corsRules: [] } } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const scope = { ...SCOPE, FileServicesName: "default" };
    const got = await server.callTool("file_services_get_service_properties", scope);
    expect(got.isError).toBeUndefined();
    const put = await server.callTool("file_services_set_service_properties", {
      ...scope,
      body: { properties: { cors: { corsRules: [] } } },
    });
    expect(put.isError).toBeUndefined();
    const badName = await server.callTool("file_services_get_service_properties", {
      ...SCOPE,
      FileServicesName: "other",
    });
    expect(badName.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(8);
    return server.callTool("does_not_exist", {}).then((result) => {
      expect(result.isError).toBe(true);
    });
  });
});
