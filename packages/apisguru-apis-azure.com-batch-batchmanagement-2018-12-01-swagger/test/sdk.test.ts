import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const ACCOUNT_URL =
  "https://management.azure.com/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/acct";

describe("SDK endpoint manifest", () => {
  test("covers all 35 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(35);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(35);
    expect(SDK_ENDPOINTS.every((e) => e.method === e.method.toUpperCase())).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("batchAccountGet builds the ARM path, api-version and bearer header", async () => {
    const account = { id: ACCOUNT_URL, name: "acct", location: "japaneast" };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", token: "tok" });
    const result = await client.batchAccountGet({ resourceGroupName: "rg", accountName: "acct" });
    expect(result).toEqual(account);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${ACCOUNT_URL}?api-version=2018-12-01`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("batchAccountCreate serialises the JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "acct" }, 201));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.batchAccountCreate({
      resourceGroupName: "rg",
      accountName: "acct",
      body: { location: "japaneast", tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "japaneast", tags: { env: "test" } });
  });

  test("poolListByBatchAccount forwards maxresults, $select and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.poolListByBatchAccount({
      resourceGroupName: "rg",
      accountName: "acct",
      maxresults: 5,
      $select: "properties/provisioningState",
      $filter: "startswith(name, 'po')",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/acct/pools");
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(url.searchParams.get("$select")).toBe("properties/provisioningState");
    expect(url.searchParams.get("$filter")).toBe("startswith(name, 'po')");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
  });

  test("certificateCreate sends If-Match and If-None-Match headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "SHA1-abc" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.certificateCreate({
      resourceGroupName: "rg",
      accountName: "acct",
      certificateName: "SHA1-abc",
      ifMatch: "*",
      ifNoneMatch: "W/\"0x1\"",
      body: { properties: { data: "base64", format: "Pfx" } },
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("W/\"0x1\"");
  });

  test("certificateUpdate omits If-None-Match when it is not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "SHA1-abc" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.certificateUpdate({
      resourceGroupName: "rg",
      accountName: "acct",
      certificateName: "SHA1-abc",
      body: { properties: { data: "base64" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[0]?.headers.get("If-None-Match")).toBeNull();
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(
      client.batchAccountSynchronizeAutoStorageKeys({ resourceGroupName: "rg", accountName: "acct" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe(`${ACCOUNT_URL}/syncAutoStorageKeys?api-version=2018-12-01`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ accountQuota: 1 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    await expect(client.locationGetQuotas({ locationName: "japaneast" })).resolves.toEqual({ accountQuota: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.batchAccountList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ResourceNotFound" } }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.poolGet({ resourceGroupName: "rg", accountName: "acct", poolName: "pool1" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.batchAccountList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Batch/operations")).toThrow("Unsupported protocol");
    const armClient = new OrchidClient();
    expect(() => armClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => armClient.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../escape" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("OrchidClient.send and URL construction", () => {
  test("send forwards method, path params and query, defaulting api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "poll1" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.send<{ name: string }>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}",
      pathParams: { resourceGroupName: "rg", accountName: "acct", poolName: "poll1" },
      query: { maxresults: 2 },
    });
    expect(result).toEqual({ name: "poll1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/batchAccounts/acct/pools/poll1")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(url.searchParams.get("maxresults")).toBe("2");
  });

  test("send honours an explicit api-version and a path-prefixed base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/tenant/", apiVersion: "2020-01-01" });
    await client.send({ method: "GET", path: "/providers/Microsoft.Batch/operations", query: { "api-version": "2019-01-01" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tenant/providers/Microsoft.Batch/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("buildUrl drops empty query values", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/providers/Microsoft.Batch/operations", {}, { empty: "", missing: undefined, nil: null, keep: 0 });
    expect(url.search).toBe("?keep=0");
  });

  test("times out a hanging request through the internal AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("timed out");
  });

  test("retries network failures up to maxRetries and then rethrows", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("socket hang up");
    expect(attempts).toBe(3);
  });

  test("surfaces a non-JSON error body as plain text", async () => {
    const { fetch } = mockFetch(() => new Response("upstream unavailable", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream unavailable");
    }
  });

  test("falls back to the base delay when Retry-After is absent", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "ServiceUnavailable" } }, 502) : json({ accountQuota: 3 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.locationGetQuotas({ locationName: "japaneast" })).resolves.toEqual({ accountQuota: 3 });
    expect(calls).toHaveLength(2);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("batch_account_get handler executes the SDK call and returns text", async () => {
    const { fetch } = mockFetch(() => json({ name: "acct" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "batch_account_get");
    if (!tool) {
      throw new Error("batch_account_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg", accountName: "acct" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"acct\"}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "InvalidAuthenticationToken" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("batch_account_get", { resourceGroupName: "rg", accountName: "ab" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("batch_account_get", { resourceGroupName: "rg", accountName: "acct" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });
});
