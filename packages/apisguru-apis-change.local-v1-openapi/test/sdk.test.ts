import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ChangeClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const donation = {
  amount: 500,
  external_id: null,
  id: "d_ZMHGi4XOLbIZNCcRdNQIYRMD",
  live_mode: true,
  merchant_id: "m_ZRXrC36KAICbIBccukOYrpz2",
  nonprofit_id: "n_t97eaBKgDzIiZpaB5miAGqmW",
  order_value: null,
  zip_code: "94104",
};

const nonprofit = {
  address_line: "8236 Leslie Gateway",
  city: "Port Jasmineview",
  classification: "C62",
  ein: "057310526",
  icon_url: "https://nonprofit-icons.s3-us-west-1.amazonaws.com/C.png",
  id: "n_LLWKUimvwSZ9A01gTdFo0uJe",
  last_verified_at: null,
  memo: null,
  mission: "Triple-buffered disintermediate projection",
  name: "BERNIER-GIBSON",
  state: "New Jersey",
  website: "http://ziemann.co/rosalind",
  zip_code: "16409-3215",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /api/v1/donations/carbon_calculate",
      "GET /api/v1/donations/carbon_stats",
      "POST /api/v1/donations/create",
      "GET /api/v1/donations/crypto_calculate",
      "GET /api/v1/donations/index",
      "GET /api/v1/donations/show",
      "GET /api/v1/nonprofits/list",
      "GET /api/v1/nonprofits/show",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ChangeClient", () => {
  test("calculateCarbonOffset sends weight and transport as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ amount: 18, nonprofit_id: "n_l8vRRYrxhw0ei8AMYto5FzU1" })
    );
    const client = new ChangeClient({ fetch });
    const result = await client.calculateCarbonOffset({ weight_lb: 3.5, transportation_method: "air" });
    expect(result.amount).toBe(18);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.getchange.io");
    expect(url.pathname).toBe("/api/v1/donations/carbon_calculate");
    expect(url.searchParams.get("weight_lb")).toBe("3.5");
    expect(url.searchParams.get("transportation_method")).toBe("air");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCarbonStats omits undefined query values", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ amount: 107, co2_tonnes_offset: 0.107, trees: 1.8 })
    );
    const client = createClient({ fetch });
    const stats = await client.getCarbonStats({});
    expect(stats.trees).toBe(1.8);
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("createDonation issues a POST with every required parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(donation));
    const client = new ChangeClient({ fetch, baseUrl: "https://sandbox.test" });
    const created = await client.createDonation({
      amount: "500",
      nonprofit_id: "n_t97eaBKgDzIiZpaB5miAGqmW",
      funding_source: "customer",
      zip_code: "94104",
    });
    expect(created.id).toBe("d_ZMHGi4XOLbIZNCcRdNQIYRMD");
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sandbox.test");
    expect(url.pathname).toBe("/api/v1/donations/create");
    expect(url.searchParams.get("funding_source")).toBe("customer");
    expect(url.searchParams.get("amount")).toBe("500");
  });

  test("buildUrl keeps a base path prefix and rejects foreign protocols", () => {
    const client = new ChangeClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1/things", { page: 2 }).toString()).toBe(
      "https://example.test/api/v1/things?page=2"
    );
    expect(client.buildUrl("v1/things").toString()).toBe("https://example.test/api/v1/things");
    expect(() => new ChangeClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/v1/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("calculateCryptoOffset and listDonations decode their payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/crypto_calculate")
        ? json({ amount: 34, nonprofit_id: "n_l8vRRYrxhw0ei8AMYto5FzU1" })
        : json({ donations: [], page: 1 })
    );
    const client = new ChangeClient({ fetch });
    const crypto = await client.calculateCryptoOffset({ currency: "eth", count: 2 });
    expect(crypto.amount).toBe(34);
    const page = await client.listDonations({ page: 1 });
    expect(page.page).toBe(1);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/donations/crypto_calculate",
      "/api/v1/donations/index",
    ]);
  });

  test("getDonation and getNonprofit forward their id parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("nonprofits") ? json(nonprofit) : json(donation)
    );
    const client = new ChangeClient({ fetch });
    const shown = await client.getDonation({ id: "d_NuYL6M2C1kjecXpWzKVODw7W" });
    expect(shown.live_mode).toBe(true);
    const org = await client.getNonprofit({ id: "n_LLWKUimvwSZ9A01gTdFo0uJe" });
    expect(org.name).toBe("BERNIER-GIBSON");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("id")).toBe("d_NuYL6M2C1kjecXpWzKVODw7W");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v1/nonprofits/show");
  });

  test("searchNonprofits encodes the name filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ nonprofits: [nonprofit], page: 1 }));
    const client = new ChangeClient({ fetch });
    const result = await client.searchNonprofits({ name: "Some Nonprofit", page: 1 });
    expect(result.nonprofits).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("name")).toBe("Some Nonprofit");
    expect(url.searchParams.get("page")).toBe("1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const expected = { amount: 2, co2_tonnes_offset: 0.2, trees: 2 };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(expected)
    );
    const client = new ChangeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCarbonStats({})).resolves.toEqual(expected);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new ChangeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCarbonStats({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 responses and keeps the structured body", async () => {
    const body = {
      code: "nonprofit_invalid",
      detail: "nonprofit_id n_invalid is invalid.",
      status: 400,
      title: "The nonprofit is invalid.",
    };
    const { fetch, calls } = mockFetch(() => json(body, 400));
    const client = new ChangeClient({ fetch, maxRetries: 3 });
    const error = await client
      .createDonation({ amount: "1", nonprofit_id: "n_invalid", funding_source: "merchant" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ChangeClient({ fetch, maxRetries: 0 });
    await expect(client.getCarbonStats({})).rejects.toThrow("Malformed JSON response");
  });

  test("sends HTTP basic authorization and forwards custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ amount: 1, co2_tonnes_offset: 0.1, trees: 1 }));
    const client = new ChangeClient({
      fetch,
      headers: { "X-Trace": "abc" },
      username: "key",
      password: "secret",
    });
    await client.getCarbonStats({});
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic a2V5OnNlY3JldA==");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ChangeClient({
      fetch: mockFetch(() => json({ amount: 1, co2_tonnes_offset: 0.1, trees: 1 })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getCarbonStats({})).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts an in-flight request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ChangeClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCarbonStats({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_carbon_offset_stats handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ amount: 107, co2_tonnes_offset: 0.107, trees: 1.8 }));
    const tools = createMcpTools(new ChangeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_carbon_offset_stats");
    if (!tool) {
      throw new Error("get_carbon_offset_stats tool missing");
    }
    const result = await tool.handler({ id: 42 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"amount":107,"co2_tonnes_offset":0.107,"trees":1.8}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("id")).toBe("42");
  });

  test("create_donation validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unauthorized" }, 401));
    const server = createMcpServer(new ChangeClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_donation", { amount: "500" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const wrongEnum = await server.callTool("create_donation", {
      amount: "500",
      nonprofit_id: "n_x",
      funding_source: "someone",
    });
    expect(wrongEnum.isError).toBe(true);
    const failure = await server.callTool("create_donation", {
      amount: "500",
      nonprofit_id: "n_x",
      funding_source: "customer",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ChangeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-change.local-v1-openapi");
  });
});
