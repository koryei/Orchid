import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OFFERS_PATH,
  OFFER_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DelegatedProviderOffer,
  type DelegatedProviderOfferList,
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

const OFFER: DelegatedProviderOffer = {
  id: "/subscriptions/36a6bf33/providers/Microsoft.Subscriptions.Admin/delegatedProviders/8bb14c82/offers/del1",
  location: "local",
  name: "8bb14c82/del1",
  type: "Microsoft.Subscriptions.Admin/delegatedProviders/offers",
  properties: {
    accessibilityState: "Private",
    delegatedOfferId: "/subscriptions/8bb14c82/providers/Microsoft.Subscriptions/delegatedOffers/x",
    displayName: "Del1",
    subscriptionCount: 0,
  },
};

const OFFER_LIST: DelegatedProviderOfferList = {
  value: [OFFER],
  nextLink: "https://adminmanagement.local.azurestack.external/next",
};

const TARGET = {
  subscriptionId: "8ab2551d-41e5-489b-9273-1cdf1cbc7dc6",
  delegatedProviderSubscriptionId: "8bb14c82-7b09-40f4-ade3-e5c71308cfcd",
};

const CONCRETE_OFFERS_PATH =
  "/subscriptions/8ab2551d-41e5-489b-9273-1cdf1cbc7dc6/providers/Microsoft.Subscriptions.Admin" +
  "/delegatedProviders/8bb14c82-7b09-40f4-ade3-e5c71308cfcd/offers";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${OFFERS_PATH}`, `GET ${OFFER_PATH}`]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "DelegatedProviderOffers_List",
      "DelegatedProviderOffers_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("delegatedProviderOffersList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.delegatedProviderOffersList(TARGET);
    expect(result).toEqual(OFFER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_OFFERS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("delegatedProviderOffersGet targets the offer item path", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER));
    const client = createClient({ fetch });
    const result = await client.delegatedProviderOffersGet({ ...TARGET, offer: "del1" });
    expect(result).toEqual(OFFER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_OFFERS_PATH}/del1`);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
  });

  test("interpolates and encodes path params and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.delegatedProviderOffersGet({ ...TARGET, offer: "del 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_OFFERS_PATH}/del%201`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.delegatedProviderOffersList(TARGET);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(OFFER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.delegatedProviderOffersList(TARGET)).resolves.toEqual(OFFER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.delegatedProviderOffersList(TARGET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.delegatedProviderOffersGet({ ...TARGET, offer: "del1" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.delegatedProviderOffersList(TARGET)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/offers")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.delegatedProviderOffersList({ ...TARGET, delegatedProviderSubscriptionId: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() => httpsClient.delegatedProviderOffersList({ ...TARGET, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/offers/{offer}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.delegatedProviderOffersList(TARGET)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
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
      client.delegatedProviderOffersList(TARGET, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${OFFERS_PATH}`, `GET ${OFFER_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delegated_provider_offers_list");
    if (!tool) {
      throw new Error("delegated_provider_offers_list tool missing");
    }
    const result = await tool.handler(TARGET);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OFFER_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_OFFERS_PATH);
  });

  test("get handler executes the SDK call with the offer path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delegated_provider_offers_get");
    if (!tool) {
      throw new Error("delegated_provider_offers_get tool missing");
    }
    const result = await tool.handler({ ...TARGET, offer: "del1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OFFER));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONCRETE_OFFERS_PATH}/del1`);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("delegated_provider_offers_get", {
      subscriptionId: "subid",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("delegated_provider_offers_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(OFFER_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.tools).toHaveLength(2);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-azsadmin-delegatedprovideroffer-2015-11-01-swagger"
    );
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("delegated_provider_offers_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(OFFER_LIST));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("delegated_provider_offers_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
