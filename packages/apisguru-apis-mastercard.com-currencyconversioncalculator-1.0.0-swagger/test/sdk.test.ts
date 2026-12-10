import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ConversionRateResponse,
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=UTF-8", ...headers },
  });
}

const conversionResponse: ConversionRateResponse = {
  name: "settlement-conversion-rate",
  description: "Settlement conversion rate and billing amount",
  date: "2017-11-03 03:59:50",
  data: {
    conversionRate: 0.57,
    crdhldBillAmt: 13.11,
    fxDate: "2019-09-30",
    transCurr: "ALL",
    crdhldBillCurr: "DZD",
    transAmt: 23,
    bankFee: 5,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /conversion-rate",
      "GET /conversion-rate-issued",
      "GET /settlement-currencies",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getConversionRate forwards every query parameter to /conversion-rate", async () => {
    const { fetch, calls } = mockFetch(() => json(conversionResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.getConversionRate({
      fxDate: "2019-09-30",
      transCurr: "ALL",
      crdhldBillCurr: "DZD",
      bankFee: 5,
      transAmt: 23,
    });
    expect(result).toEqual(conversionResponse);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.mastercard.com");
    expect(url.pathname).toBe("/mcapi/settlement/currencyrate/conversion-rate");
    expect(url.searchParams.get("fxDate")).toBe("2019-09-30");
    expect(url.searchParams.get("transCurr")).toBe("ALL");
    expect(url.searchParams.get("crdhldBillCurr")).toBe("DZD");
    expect(url.searchParams.get("bankFee")).toBe("5");
    expect(url.searchParams.get("transAmt")).toBe("23");
  });

  test("getConversionRate omits an undefined bankFee", async () => {
    const { fetch, calls } = mockFetch(() => json(conversionResponse));
    const client = createClient({ fetch });
    await client.getConversionRate({
      fxDate: "2019-09-30",
      transCurr: "INR",
      crdhldBillCurr: "USD",
      transAmt: 345,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("bankFee")).toBe(false);
    expect(url.searchParams.get("transAmt")).toBe("345");
  });

  test("isRateIssued sends the optional date and decodes the envelope", async () => {
    const payload = {
      name: "settlement-conversion-rate-issued",
      description: "Is settlement conversion rate issued",
      date: "2017-11-03 04:07:18",
      data: { rateIssued: "Yes" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.isRateIssued({ date: "2019-08-08" });
    expect(result.data?.rateIssued).toBe("Yes");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/mcapi/settlement/currencyrate/conversion-rate-issued");
    expect(url.searchParams.get("date")).toBe("2019-08-08");
  });

  test("getSettlementCurrencies decodes the currency list", async () => {
    const payload = {
      name: "settlement-currency",
      description: "A list of settlement active currencies",
      date: "11-2017-03 03:54:47",
      data: {
        currencies: [
          { alphaCd: "AFN", currNam: "AFGHANISTAN AFGHANI" },
          { alphaCd: "ALL", currNam: "ALBANIAN LEK" },
        ],
      },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getSettlementCurrencies();
    expect(result.data?.currencies?.map((c) => c.alphaCd)).toEqual(["AFN", "ALL"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/settlement-currencies");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ data: { currencies: [] } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSettlementCurrencies()).resolves.toEqual({ data: { currencies: [] } });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.isRateIssued().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSettlementCurrencies()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSettlementCurrencies()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSettlementCurrencies({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/settlement-currencies")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nB: c" }, maxRetries: 0 });
    await expect(client.getSettlementCurrencies()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /conversion-rate",
      "GET /conversion-rate-issued",
      "GET /settlement-currencies",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_conversion_rate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(conversionResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_conversion_rate");
    if (!tool) {
      throw new Error("get_conversion_rate tool missing");
    }
    const result = await tool.handler({
      fxDate: "2019-09-30",
      transCurr: "ALL",
      crdhldBillCurr: "DZD",
      transAmt: 23,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data.conversionRate).toBe(0.57);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("transCurr")).toBe("ALL");
  });

  test("is_rate_issued handler rejects invalid dates and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("is_rate_issued", { date: "08/08/2019" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("is_rate_issued", { date: "2019-08-08" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("get_settlement_currencies handler returns the serialized payload", async () => {
    const { fetch } = mockFetch(() => json({ data: { currencies: [{ alphaCd: "ALL" }] } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_settlement_currencies", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"data":{"currencies":[{"alphaCd":"ALL"}]}}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
