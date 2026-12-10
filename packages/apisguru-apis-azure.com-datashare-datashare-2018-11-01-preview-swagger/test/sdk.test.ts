import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeSegment,
  sanitizeHeaderValue,
  type Account,
  type FetchLike,
  type Share,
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

const ACCOUNT_SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  accountName: "account-1",
};

const SHARE_SCOPE = { ...ACCOUNT_SCOPE, shareName: "share-1" };

const ACCOUNT: Account = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DataShare/accounts/account-1",
  name: "account-1",
  type: "Microsoft.DataShare/Accounts",
  location: "West US 2",
  identity: { type: "SystemAssigned" },
  properties: { provisioningState: "Succeeded", userName: "John Smith" },
};

const SHARE: Share = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DataShare/accounts/account-1/shares/share-1",
  name: "share-1",
  type: "Microsoft.DataShare/Share",
  properties: { shareKind: "CopyBased", terms: "Confidential" },
};

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(50);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(50);
    expect(keys.has("GET /providers/Microsoft.DataShare/ListInvitations")).toBe(true);
    expect(keys.has("POST /providers/Microsoft.DataShare/locations/{location}/RejectInvitation")).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings/{dataSetMappingName}"
      )
    ).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.DataShare/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    expect(await client.operationsList()).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DataShare/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = createClient({ fetch, accessToken: "bearer-token" });
    expect(
      await client.accountsGet({ subscriptionId: "sub 1", resourceGroupName: "rg 1", accountName: "acc 1" })
    ).toEqual(ACCOUNT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%201/providers/Microsoft.DataShare/accounts/acc%201"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer bearer-token");
  });

  test("accountsCreate sends the JSON body with PUT and a content type", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.accountsCreate({ ...ACCOUNT_SCOPE, body: ACCOUNT });
    expect(created.name).toBe("account-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ACCOUNT);
  });

  test("accountsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(await client.accountsDelete(ACCOUNT_SCOPE)).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("sharesListByAccount forwards the continuation token", async () => {
    const payload = { value: [SHARE], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    expect(await client.sharesListByAccount({ ...ACCOUNT_SCOPE, skipToken: "token-2" })).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skipToken")).toBe("token-2");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DataShare/accounts/account-1/shares"
    );
  });

  test("sharesCreate issues PUT on the share path", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE));
    const client = new OrchidClient({ fetch });
    expect(await client.sharesCreate({ ...SHARE_SCOPE, body: SHARE })).toEqual(SHARE);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/shares/share-1")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(SHARE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.sharesGet(SHARE_SCOPE)).toEqual(SHARE);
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

  test("rejects unsafe path params, CRLF headers and bad protocols", () => {
    const badProtocol = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => badProtocol.buildUrl("/providers/Microsoft.DataShare/operations")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(client.buildUrl("/providers/Microsoft.DataShare/operations").origin).toBe(
      "https://management.azure.com"
    );
    expect(() => encodeSegment("", "accountName")).toThrow("Missing required path parameter");
    expect(() => encodeSegment("../etc/passwd", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("a/b", "shareName")).toThrow("Unsafe path parameter");
    expect(() => sanitizeHeaderValue("a\r\nb")).toThrow("Invalid CRLF sequence");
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
    expect(MCP_TOOLS).toHaveLength(50);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(50);
    expect(keys).toContain("GET /providers/Microsoft.DataShare/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/providerShareSubscriptions/{providerShareSubscriptionId}/revoke"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.DataShare/operations/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tool = createMcpTools(new OrchidClient({ fetch })).find((e) => e.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("shares_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("shares_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("shares_get", SHARE_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("accounts_create forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("accounts_create", { ...ACCOUNT_SCOPE, body: ACCOUNT });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(50);
  });

  test("data_sets_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find((e) => e.name === "data_sets_delete");
    if (!tool) {
      throw new Error("data_sets_delete tool missing");
    }
    const result = await tool.handler({ ...SHARE_SCOPE, dataSetName: "Dataset1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
