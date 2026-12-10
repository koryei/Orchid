import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathParam,
  type FetchLike,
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

const giftCard = {
  id: "954",
  redemptionToken: "32ScL57220Vapb8pc50HJ3mWH1cl1L8x",
  redemptionCode: "***********ASDQ",
  balance: 0,
  relationName: "cardName",
  emissionDate: "2014-04-24T20:22:58.163",
  expiringDate: "2016-01-01T00:00:00",
  caption: "Programa Vtex Fidelidade",
  transactions: { href: "cards/954/transactions" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /giftcards",
      "POST /giftcards/_search",
      "GET /giftcards/{giftCardID}",
      "GET /giftcards/{giftCardID}/transactions",
      "POST /giftcards/{giftCardID}/transactions",
      "GET /giftcards/{giftCardID}/transactions/{transactionID}",
      "GET /giftcards/{giftCardID}/transactions/{transactionID}/authorization",
      "GET /giftcards/{giftCardID}/transactions/{transactionID}/cancellations",
      "POST /giftcards/{giftCardID}/transactions/{transactionID}/cancellations",
      "GET /giftcards/{giftCardID}/transactions/{transactionID}/settlements",
      "POST /giftcards/{giftCardID}/transactions/{transactionID}/settlements",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("createGiftCard posts a JSON body and sends the VTEX credentials", async () => {
    const { fetch, calls } = mockFetch(() => json(giftCard));
    const client = new OrchidClient({ fetch, appKey: "app-key", appToken: "app-token" });
    const created = await client.createGiftCard({ caption: "rewards", profileId: "1234" });
    expect(created).toEqual(giftCard);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://vtex.local/giftcards");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("app-key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("app-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ caption: "rewards", profileId: "1234" });
  });

  test("searchGiftCards forwards the REST-Range pagination header", async () => {
    const payload = { items: [{ id: "589", _self: { href: "cards/589" } }], paging: { page: 0, pages: 1, perPage: 10, total: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, baseUrl: "https://account.vtexcommercestable.com.br/api/" });
    const result = await client.searchGiftCards({ cart: { grandTotal: 10 } }, { restRange: "giftcard=0-49" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://account.vtexcommercestable.com.br");
    expect(url.pathname).toBe("/api/giftcards/_search");
    expect(calls[0]?.headers.get("REST-Range")).toBe("giftcard=0-49");
  });

  test("getGiftCardById interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(giftCard));
    const client = new OrchidClient({ fetch });
    await client.getGiftCardById("954");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcards/954");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("transaction helpers hit every nested path", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/authorization")) {
        return json({ date: "2016-01-01T00:00:00", oid: "7cf8", value: 123.4 });
      }
      if (url.pathname.endsWith("/cancellations") && url.search.length === 0) {
        return json([{ date: "2016-04-06T00:00:00", id: "239d", value: 13.4 }]);
      }
      if (url.pathname.endsWith("/settlements")) {
        return json([{ date: "2016-04-06T00:00:00", oid: "b8e0", value: 17.4 }]);
      }
      return json({ _self: { href: "cards/890/transactions/268" }, id: "268" });
    });
    const client = new OrchidClient({ fetch });
    await client.getGiftCardTransactions("890");
    await client.createGiftCardTransaction("890", { operation: "Debit", value: 3 });
    await client.getGiftCardTransactionById("890", "268");
    await client.getTransactionAuthorizations("890", "268");
    await client.getTransactionCancellations("890", "268");
    await client.getTransactionSettlements("890", "268");
    await client.settleGiftCardTransaction("890", "268", { requestId: "6360f", value: 17.4 });
    await client.cancelGiftCardTransaction("890", "268", { requestId: "6360f", value: 13 });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /giftcards/890/transactions",
      "POST /giftcards/890/transactions",
      "GET /giftcards/890/transactions/268",
      "GET /giftcards/890/transactions/268/authorization",
      "GET /giftcards/890/transactions/268/cancellations",
      "GET /giftcards/890/transactions/268/settlements",
      "POST /giftcards/890/transactions/268/settlements",
      "POST /giftcards/890/transactions/268/cancellations",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(giftCard)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGiftCardById("954")).resolves.toEqual(giftCard);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGiftCardById("954").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createGiftCard({ caption: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGiftCardById("954")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getGiftCardById("954", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsafe protocols, cross-origin paths and traversal params", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/giftcards")).toThrow(
      "Unsupported protocol"
    );
    expect(() => encodePathParam("../admin")).toThrow("Unsafe path parameter");
    expect(() => encodePathParam("a/b")).toThrow("Unsafe path parameter");
    expect(encodePathParam("b47690")).toBe("b47690");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(giftCard));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nEvil: 1" } });
    await expect(client.getGiftCardById("954")).rejects.toThrow("Invalid CRLF sequence");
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

  test("get_gift_card_by_id handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(giftCard));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_gift_card_by_id");
    if (!tool) {
      throw new Error("get_gift_card_by_id tool missing");
    }
    const result = await tool.handler({ giftCardID: "954" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(giftCard);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_gift_card_by_id", { giftCardID: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_gift_card", { body: { caption: "x" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("search tool runs and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({ items: [], paging: { page: 0, pages: 0, perPage: 10, total: 0 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("search_gift_cards", { body: { cart: {} }, restRange: "giftcard=0-9" });
    expect(ok.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
