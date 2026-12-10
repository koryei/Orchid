import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { fillPath } from "../src/fillPath";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /suggestions",
      "GET /suggestions/configuration",
      "PUT /suggestions/configuration",
      "GET /suggestions/configuration/autoapproval/toggle",
      "PUT /suggestions/configuration/autoapproval/toggle",
      "PUT /suggestions/configuration/autoapproval/toggle/seller/{sellerId}",
      "GET /suggestions/configuration/seller/{sellerId}",
      "PUT /suggestions/configuration/seller/{sellerId}",
      "PUT /suggestions/matches/action/{actionName}",
      "DELETE /suggestions/{sellerId}/{sellerSkuId}",
      "GET /suggestions/{sellerId}/{sellerSkuId}",
      "PUT /suggestions/{sellerId}/{sellerSkuId}",
      "GET /suggestions/{sellerId}/{sellerskuid}/versions",
      "GET /suggestions/{sellerId}/{sellerskuid}/versions/{version}",
      "PUT /suggestions/{sellerId}/{sellerskuid}/versions/{version}/matches/{matchid}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath encodes path parameters", () => {
    expect(
      fillPath("/suggestions/{sellerId}/{sellerSkuId}", { sellerId: "a b", sellerSkuId: "1/2" })
    ).toBe("/suggestions/a%20b/1%2F2");
    expect(() => fillPath("/suggestions/{sellerId}", {})).toThrow('Missing path parameter "sellerId"');
  });
});

describe("OrchidClient", () => {
  test("getSuggestions forwards filters as query params and hits /suggestions", async () => {
    const { fetch, calls } = mockFetch(() => json([{ SellerId: "seller1" }]));
    const client = new OrchidClient({ fetch });
    const result = await client.getSuggestions({
      accountName: "apiexamples",
      status: "accepted",
      _from: 1,
      _to: 50,
    });
    expect(result).toEqual([{ SellerId: "seller1" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/suggestions");
    expect(url.searchParams.get("accountName")).toBe("apiexamples");
    expect(url.searchParams.get("status")).toBe("accepted");
    expect(url.searchParams.get("_from")).toBe("1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends app key and token headers when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ Enabled: true }));
    const client = createClient({ fetch, appKey: "key-1", appToken: "token-1" });
    await client.getAutoApproveStatus({ accountName: "apiexamples", sellerId: "seller123" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/suggestions/configuration/autoapproval/toggle");
    expect(url.searchParams.get("sellerId")).toBe("seller123");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
  });

  test("saveAccountConfig serializes the JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ MatchFlux: "autoApprove" }));
    const client = new OrchidClient({ fetch });
    const payload = {
      MatchFlux: "autoApprove",
      Matchers: [],
      Score: { Approve: 80, Reject: 30 },
      SpecificationsMapping: [],
    };
    const result = await client.saveAccountConfig({ accountName: "apiexamples" }, payload);
    expect(result).toEqual({ MatchFlux: "autoApprove" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("getSuggestion builds the templated path from path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ SellerId: "seller123" }));
    const client = new OrchidClient({ fetch });
    await client.getSuggestion({ sellerId: "seller123", sellerSkuId: "1234" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/suggestions/seller123/1234");
    expect(calls[0]?.method).toBe("GET");
  });

  test("matchMultiple PUTs an array body to the action path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.matchMultiple({ accountName: "apiexamples", actionName: "newproduct" }, [
      {
        itemId: "1",
        versionId: "2",
        matchId: "3",
        matcherId: "vtex-matcher",
        categoryId: 12,
        sellerId: "s1",
      },
    ]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/suggestions/matches/action/newproduct");
    expect(url.searchParams.get("accountName")).toBe("apiexamples");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toHaveLength(1);
  });

  test("deleteSuggestion issues a DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteSuggestion({ sellerId: "seller123", sellerSkuId: "1234" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Enabled: false })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccountConfig({ accountName: "apiexamples" })).resolves.toEqual({
      Enabled: false,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getVersions({ sellerId: "s", sellerskuid: "k" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getSellerAccountConfig({ accountName: "a", sellerId: "s" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getVersions({ sellerId: "s", sellerskuid: "k" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getSuggestion({ sellerId: "s", sellerSkuId: "k" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/suggestions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_suggestion handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ SellerId: "seller123" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_suggestion");
    if (!tool) {
      throw new Error("get_suggestion tool missing");
    }
    const result = await tool.handler({ sellerId: "seller123", sellerSkuId: "1234" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"SellerId":"seller123"}');
  });

  test("save_account_config validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("save_account_config", { accountName: "a" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("save_account_config", {
      accountName: "a",
      MatchFlux: "autoApprove",
      Matchers: [],
      Score: { Approve: 80, Reject: 30 },
      SpecificationsMapping: [],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
