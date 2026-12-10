import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.api+json", ...headers },
  });
}

const collection = {
  data: [{ id: "bnk_ROO9xUfcBUwOIsqI", type: "banks", attributes: { name: "Test" } }],
  meta: { total: 1, pages: 1 },
  links: { first: "/v1/banks?page[number]=1", last: "/v1/banks?page[number]=1" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /banks",
      "GET /banks/{id}",
      "GET /countries",
      "GET /countries/{id}",
      "GET /currencies",
      "GET /currencies/{id}",
      "GET /deposit-methods",
      "GET /deposit-methods/{id}",
      "GET /exchangers",
      "GET /exchangers/{id}",
      "GET /merchant-industries",
      "GET /merchant-industries/{id}",
      "GET /organizations",
      "GET /organizations/{id}",
      "GET /payment-methods",
      "GET /payment-methods/{id}",
      "GET /payment-providers",
      "GET /payment-providers/{id}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBanks serialises pagination, filters and sort", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    const result = await client.listBanks({
      pageNumber: 2,
      pageSize: 10,
      sortCode: "305299",
      status: "active",
      sort: ["-name", "code"],
    });
    expect(result.meta?.total).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.openfintech.io");
    expect(url.pathname).toBe("/v1/banks");
    expect(url.searchParams.get("page[number]")).toBe("2");
    expect(url.searchParams.get("page[size]")).toBe("10");
    expect(url.searchParams.get("filter[sort_code]")).toBe("305299");
    expect(url.searchParams.get("filter[status]")).toBe("active");
    expect(url.searchParams.get("sort")).toBe("-name,code");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.api+json");
  });

  test("getBank encodes the id and hits the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "bnk_1", type: "banks" } }));
    const client = createClient({ fetch });
    const result = await client.getBank("bnk_1");
    expect(result.data?.id).toBe("bnk_1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/banks/bnk_1");
  });

  test("listCountries forwards region and sub_region arrays", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [], meta: { total: 0, pages: 0 } }));
    const client = new OrchidClient({ fetch });
    await client.listCountries({ region: ["europe", "asia"], subRegion: ["western_europe"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/countries");
    expect(url.searchParams.get("filter[region]")).toBe("europe,asia");
    expect(url.searchParams.get("filter[sub_region]")).toBe("western_europe");
  });

  test("listCurrencies maps camelCase params onto bracketed query keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.listCurrencies({
      codeIsoAlpha3: "UAH",
      codeIsoNumeric3: 980,
      currencyType: ["national"],
      category: ["cards"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter[code_iso_alpha3]")).toBe("UAH");
    expect(url.searchParams.get("filter[code_iso_numeric3]")).toBe("980");
    expect(url.searchParams.get("filter[currency_type]")).toBe("national");
    expect(url.searchParams.get("filter[category]")).toBe("cards");
  });

  test("every remaining collection endpoint targets its documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.listDepositMethods({ category: ["wallet"] });
    await client.listExchangers({ status: "active" });
    await client.listMerchantIndustries();
    await client.listOrganizations({ industries: "psp" });
    await client.listPaymentMethods({ processorName: "TOT Just Pay" });
    await client.listPaymentProviders({ types: ["aggregator"], features: ["multi_currency"] });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v1/deposit-methods",
      "/v1/exchangers",
      "/v1/merchant-industries",
      "/v1/organizations",
      "/v1/payment-methods",
      "/v1/payment-providers",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter[category]")).toBe("wallet");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("filter[industries]")).toBe("psp");
    expect(new URL(calls[5]?.url ?? "").searchParams.get("filter[types]")).toBe("aggregator");
  });

  test("every single-resource endpoint targets its documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "x" } }));
    const client = new OrchidClient({ fetch });
    await client.getCountry("UA");
    await client.getCurrency("UAH");
    await client.getDepositMethod("dm_1");
    await client.getExchanger("exch_1");
    await client.getMerchantIndustry("merchind_1");
    await client.getOrganization("org_1");
    await client.getPaymentMethod("pm_1");
    await client.getPaymentProvider("psp_1");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v1/countries/UA",
      "/v1/currencies/UAH",
      "/v1/deposit-methods/dm_1",
      "/v1/exchangers/exch_1",
      "/v1/merchant-industries/merchind_1",
      "/v1/organizations/org_1",
      "/v1/payment-methods/pm_1",
      "/v1/payment-providers/psp_1",
    ]);
  });

  test("omits undefined, null and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.listBanks({ code: "", status: undefined, pageNumber: undefined });
    expect([...new URL(calls[0]?.url ?? "").searchParams.keys()]).toEqual([]);
  });

  test("honours a custom baseUrl with a trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v1/" });
    await client.listPaymentProviders();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/payment-providers");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBanks()).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: ["down"] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBanks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: ["down"] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: ["bad"] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBank("nope")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCountries()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBanks({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/banks")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listBanks()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_banks handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_banks");
    if (!tool) {
      throw new Error("list_banks tool missing");
    }
    const result = await tool.handler({ pageSize: 10, status: "active" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}").meta.total).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page[size]")).toBe("10");
    expect(url.searchParams.get("filter[status]")).toBe("active");
  });

  test("get_currency handler validates input and forwards the id", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "UAH", type: "currencies" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_currency", { id: 5 });
    expect(invalid.isError).toBe(true);
    const injection = await server.callTool("get_currency", { id: "../admin" });
    expect(injection.isError).toBe(true);
    const ok = await server.callTool("get_currency", { id: "UAH" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/currencies/UAH");
  });

  test("list_payment_providers handler rejects unknown filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_payment_providers", { bogus: true });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("list_payment_providers", { types: ["acquirer"], pageNumber: 3 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter[types]")).toBe("acquirer");
    expect(url.searchParams.get("page[number]")).toBe("3");
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: ["boom"] }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_organization", { id: "org_1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-openfintech.io-2017-08-24-swagger");
  });
});
