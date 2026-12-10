import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DELEGATED_PROVIDER_OFFERS_PATH,
  DELEGATED_PROVIDER_OFFER_PATH,
  OFFERS_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Offer,
  type OfferList,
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

const PROVIDER_ID = "0af9c33b-f7ac-4161-add5-17b2f0b6a669";
const OFFER_NAME = "TestOffer-def2432b-81ef-4480-9211-c18e808c3d1b";

const OFFER: Offer = {
  description: "",
  displayName: OFFER_NAME,
  id: `/delegatedProviders/default/offers/${OFFER_NAME}`,
  name: OFFER_NAME,
};

const OFFERS: OfferList = { value: [OFFER] };

const CONCRETE_LIST_PATH = `/delegatedProviders/${PROVIDER_ID}/offers`;
const CONCRETE_GET_PATH = `${CONCRETE_LIST_PATH}/${OFFER_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${DELEGATED_PROVIDER_OFFERS_PATH}`,
      `GET ${DELEGATED_PROVIDER_OFFER_PATH}`,
      `GET ${OFFERS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("delegatedProviderOffersList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFERS));
    const client = new OrchidClient({ fetch });
    const result = await client.delegatedProviderOffersList({ delegatedProviderId: PROVIDER_ID });
    expect(result).toEqual(OFFERS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONCRETE_LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("delegatedProviderOffersGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.delegatedProviderOffersGet({
      delegatedProviderId: PROVIDER_ID,
      offerName: "Test Offer",
    });
    expect(result).toEqual(OFFER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_LIST_PATH}/Test%20Offer`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("offersList hits the root provider collection", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFERS));
    const client = new OrchidClient({ fetch });
    const result = await client.offersList();
    expect(result).toEqual(OFFERS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(OFFERS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.delegatedProviderOffersGet({
      delegatedProviderId: PROVIDER_ID,
      offerName: OFFER_NAME,
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(OFFERS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.offersList()).resolves.toEqual(OFFERS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.offersList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.offersList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.offersList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/offers")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    await expect(
      httpsClient.delegatedProviderOffersGet({
        delegatedProviderId: PROVIDER_ID,
        offerName: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      httpsClient.delegatedProviderOffersList({ delegatedProviderId: "" })
    ).rejects.toThrow("Missing required path parameter");
    expect(() => httpsClient.buildPath("/offers/{offerName}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFERS));
    const client = new OrchidClient({ fetch });
    await expect(client.offersList()).resolves.toEqual(OFFERS);
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.offersList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.offersList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${DELEGATED_PROVIDER_OFFERS_PATH}`,
      `GET ${DELEGATED_PROVIDER_OFFER_PATH}`,
      `GET ${OFFERS_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${OFFER_NAME}`) ? json(OFFER) : json(OFFERS)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "delegated_provider_offers_list");
    const getTool = tools.find((entry) => entry.name === "delegated_provider_offers_get");
    const rootTool = tools.find((entry) => entry.name === "offers_list");
    if (!listTool || !getTool || !rootTool) {
      throw new Error("offer tools missing");
    }
    const listResult = await listTool.handler({ delegatedProviderId: PROVIDER_ID });
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(OFFERS));
    const getResult = await getTool.handler({
      delegatedProviderId: PROVIDER_ID,
      offerName: OFFER_NAME,
    });
    expect(getResult.isError).toBeUndefined();
    expect(getResult.content[0]?.text).toBe(JSON.stringify(OFFER));
    const rootResult = await rootTool.handler({});
    expect(rootResult.isError).toBeUndefined();
    expect(rootResult.content[0]?.text).toBe(JSON.stringify(OFFERS));
    expect(calls).toHaveLength(3);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("offers_list", { unexpected: true });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("offers_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(OFFERS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(3);
    expect(server.tools).toHaveLength(3);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("delegated_provider_offers_list", {
      delegatedProviderId: PROVIDER_ID,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(OFFERS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFERS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("delegated_provider_offers_list tool missing");
    }
    const result = await tool.handler({ delegatedProviderId: PROVIDER_ID, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
