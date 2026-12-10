import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GiftCardHubClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER, createClient as reExportedCreateClient } from "../src/index";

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

const providerBody = {
  serviceUrl: "https://api.vtex.com.br/basedevmkp",
  oauthProvider: "vtex",
  preAuthEnabled: true,
  cancelEnabled: true,
};

const cartBody = {
  grandTotal: 182,
  items: [{ id: "2000002", name: null, price: 200, productId: "2000000", quantity: 1, refId: "MEV41" }],
  itemsTotal: 200,
  discounts: -20,
  shipping: 2,
  taxes: 0,
  redemptionCode: null,
  relationName: null,
};

const clientBody = {
  id: "3b1abc17-988e-4a14-8b7f-31fc6a5b955c",
  email: "email@domain.com",
  document: "42151783120",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(15);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("GET /giftcardproviders");
    expect(keys).toContain("DELETE /giftcardproviders/{giftCardProviderID}");
    expect(keys).toContain("PUT /giftcardproviders/{giftCardProviderID}");
    expect(keys).toContain("GET /giftcardproviders/{giftCardProviderId}");
    expect(keys).toContain(
      "GET /giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{transactionID}/authorization"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("GiftCardHubClient routing", () => {
  test("listAllGiftCardProviders sends GET with the default REST-Range header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "provider-1" }]));
    const client = new GiftCardHubClient({ fetch, appKey: "key", appToken: "token" });
    const result = await client.listAllGiftCardProviders();
    expect(result).toEqual([{ id: "provider-1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcardproviders");
    expect(calls[0]?.headers.get("REST-Range")).toBe("resources=0-49");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteGiftCardProviderById encodes the path segment and sends DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.deleteGiftCardProviderById("provider/1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://example.test/api/giftcardproviders/provider%2F1");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("createOrUpdateGiftCardProviderById sends the JSON body and vendor content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "provider-1" }));
    const client = new GiftCardHubClient({ fetch });
    await client.createOrUpdateGiftCardProviderById("provider-1", providerBody);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcardproviders/provider-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe(
      "application/vnd.vtex.giftcardproviders.v1+json"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(providerBody);
  });

  test("createGiftCardInGiftCardProvider posts the gift card payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "card-1" }));
    const client = new GiftCardHubClient({ fetch });
    const payload = {
      relationName: "loyalty-program",
      emissionDate: "2011-02-04T17:02:19.17",
      expiringDate: "2020-02-04T17:02:19.17",
      caption: "Loyalty Program",
      restrictedToOwner: true,
      multipleRedemptions: true,
      multipleCredits: true,
      profileId: "92de2449-0e02-4ca9-a4aa-a09cc9d8f7ff",
    };
    await client.createGiftCardInGiftCardProvider("provider-1", payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcardproviders/provider-1/giftcards");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("getGiftCardFromGiftCardProvider posts the search body to _search", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "card-1" }]));
    const client = new GiftCardHubClient({ fetch });
    await client.getGiftCardFromGiftCardProvider(
      "provider-1",
      { cart: cartBody, client: clientBody },
      { restRange: "resources=0-9" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcardproviders/provider-1/giftcards/_search");
    expect(calls[0]?.headers.get("REST-Range")).toBe("resources=0-9");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ cart: cartBody, client: clientBody });
  });

  test("getGiftCardFromGiftCardProviderById builds the nested path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "6" }));
    const client = new GiftCardHubClient({ fetch });
    await client.getGiftCardFromGiftCardProviderById("provider-1", "6");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcardproviders/provider-1/giftcards/6");
  });

  test("transaction collection endpoints resolve to their nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new GiftCardHubClient({ fetch });
    await client.listAllGiftCardTransactions("p", "c");
    await client.listAllGiftCardCancellationTransactions("p", "c", "t");
    await client.listAllGiftCardSettlementTransactions("p", "c", "t");
    await client.getGiftCardTransactionById("p", "c", "tx");
    await client.getGiftCardAuthorizationTransaction("p", "c", "tx");
    expect(calls.map((call) => call.url)).toEqual([
      "https://vtex.local/giftcardproviders/p/giftcards/c/transactions",
      "https://vtex.local/giftcardproviders/p/giftcards/c/transactions/t/cancellations",
      "https://vtex.local/giftcardproviders/p/giftcards/c/transactions/t/settlements",
      "https://vtex.local/giftcardproviders/p/giftcards/c/transactions/tx",
      "https://vtex.local/giftcardproviders/p/giftcards/c/transactions/tx/authorization",
    ]);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
  });

  test("createGiftCardSettlementTransaction uses the charset content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new GiftCardHubClient({ fetch });
    await client.createGiftCardSettlementTransaction("p", "c", "t", {
      client: clientBody,
      cart: cartBody,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://vtex.local/giftcardproviders/p/giftcards/c/transactions/t/settlements"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json;charset=utf-8");
  });

  test("getGiftCardProviderById hits the singular provider path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "provider-1" }));
    const client = new GiftCardHubClient({ fetch });
    await client.getGiftCardProviderById("provider-1");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcardproviders/provider-1");
  });
});

describe("GiftCardHubClient resilience", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "p" }])
    );
    const client = new GiftCardHubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllGiftCardProviders()).resolves.toEqual([{ id: "p" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new GiftCardHubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGiftCardProviderById("p").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 provider errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "O provider nao existe." }, 404));
    const client = new GiftCardHubClient({ fetch, maxRetries: 3 });
    await expect(client.getGiftCardProviderById("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text bodies when the provider answers text/plain", async () => {
    const { fetch } = mockFetch(() => new Response("OK", { status: 200 }));
    const client = new GiftCardHubClient({ fetch });
    await expect(client.deleteGiftCardProviderById("p")).resolves.toBe("OK");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GiftCardHubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAllGiftCardProviders({ signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new GiftCardHubClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/giftcardproviders")).toThrow("Unsupported protocol");
    const injected = new GiftCardHubClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nHost: evil" },
    });
    await expect(injected.listAllGiftCardProviders()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(15);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all_gift_card_providers handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "provider-1" }]));
    const tools = createMcpTools(new GiftCardHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_all_gift_card_providers");
    if (!tool) {
      throw new Error("list_all_gift_card_providers tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"provider-1\"}]");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcardproviders");
  });

  test("get_gift_card_provider_by_id validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 404));
    const server = createMcpServer(new GiftCardHubClient({ fetch }));
    const invalid = await server.callTool("get_gift_card_provider_by_id", { giftCardProviderId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_gift_card_provider_by_id", {
      giftCardProviderId: "missing",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_gift_card_transaction forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ transactionId: "t-1" }));
    const tools = createMcpTools(new GiftCardHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_gift_card_transaction");
    if (!tool) {
      throw new Error("create_gift_card_transaction tool missing");
    }
    const result = await tool.handler({
      giftCardProviderID: "p",
      giftCardID: "c",
      body: {
        operation: "Credit",
        value: 28.4,
        description: "Order v2915869org-01",
        redemptionToken: null,
        redemptionCode: null,
        requestId: "v2915869org-01",
        orderInfo: {
          orderId: "v2915869org-01",
          sequence: 2915869,
          cart: {
            items: [
              {
                id: "2000330",
                name: "T-Shirt M",
                price: 15,
                productId: "2000196",
                quantity: 1,
                refId: null,
                discount: 0,
                priceTags: [],
                shippingDiscount: 0,
                value: 15,
              },
            ],
            grandTotal: 0,
            discounts: 0,
            shipping: 0,
            taxes: 0,
            itemsTotal: 15,
          },
          clientProfile: {
            email: "email@domain.com",
            firstName: "John",
            lastName: "Smith",
            document: "10617764093",
            documentType: "cpf",
            phone: "+5521993759875",
            birthDate: "0001-01-01T00:00:00",
            isCorporate: false,
          },
          shipping: {
            receiverName: "John Smith",
            postalCode: "24417-246",
            city: "Leblon",
            state: "RJ",
            country: "BRA",
            street: "Rua Aidea Barreto do Couto",
            number: "9678",
            neighborhood: "address",
            complement: "address",
            reference: "address",
          },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vtex.local/giftcardproviders/p/giftcards/c/transactions");
    expect(JSON.parse(calls[0]?.body ?? "{}").value).toBe(28.4);
  });

  test("unknown tools return an error result and the default server is complete", async () => {
    const server = createMcpServer(new GiftCardHubClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
    expect(MCP_SERVER.listTools()).toHaveLength(15);
    expect(typeof reExportedCreateClient).toBe("function");
  });
});
