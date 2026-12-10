import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const singleBet = { type: "W", stake: 2.5, selectionId: "OB_OU00000001", priceType: "L", priceNum: 1, priceDen: 2 };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /bet/complex",
      "POST /bet/single",
      "POST /betslips",
      "GET /freebets",
      "GET /history",
      "PUT /{betId}/cashin",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("placeSingleBet posts JSON with auth headers", async () => {
    const placed = [{ id: "51097", receipt: "O/0013333/0000109/F", numLines: 1, totalStake: 2.5 }];
    const { fetch, calls } = mockFetch(() => json(placed));
    const client = new OrchidClient({ fetch, apiKey: "key-123", apiSecret: "secret-123", apiTicket: "TGT-1" });
    const result = await client.placeSingleBet(singleBet);
    expect(result).toEqual(placed);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://sandbox.whapi.com/v2/bets/bet/single");
    expect(calls[0]?.headers.get("apiKey")).toBe("key-123");
    expect(calls[0]?.headers.get("apiSecret")).toBe("secret-123");
    expect(calls[0]?.headers.get("apiTicket")).toBe("TGT-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(singleBet);
  });

  test("placeComplexBet forwards field selection query params", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.placeComplexBet(
      {
        bets: [
          {
            number: 1,
            typeCode: "SGL",
            stake: 2,
            legs: [
              {
                type: "W",
                parts: [{ selectionId: 1, priceType: 1, priceNum: 1, priceDen: 2, includeInMultiple: true }],
              },
            ],
          },
        ],
      },
      { fields: ["id", "receipt"], include: "legs", exclude: ["stake"] }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/bets/bet/complex");
    expect(url.searchParams.get("fields")).toBe("id,receipt");
    expect(url.searchParams.get("include")).toBe("legs");
    expect(url.searchParams.get("exclude")).toBe("stake");
  });

  test("getBetHistory builds paging and filter query params", async () => {
    const history = {
      bets: [
        {
          id: "797",
          typeCode: "SGL",
          typeName: "Single",
          transDateTime: "2016-01-05 14:27:58",
          settled: false,
          stake: 0.12,
          status: "N",
          winnings: 0.26,
          estimatedReturns: 0.26,
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(history));
    const client = new OrchidClient({ fetch });
    const result = await client.getBetHistory({
      dateFrom: "2013-09-25T13:34:20",
      dateTo: "2013-09-26T13:34:20",
      page: 2,
      pageSize: 25,
      sort: "transDateTime,desc",
      settled: false,
    });
    expect(result).toEqual(history);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/bets/history");
    expect(url.searchParams.get("dateFrom")).toBe("2013-09-25T13:34:20");
    expect(url.searchParams.get("dateTo")).toBe("2013-09-26T13:34:20");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("sort")).toBe("transDateTime,desc");
    expect(url.searchParams.get("settled")).toBe("false");
  });

  test("getFreeBets handles a 204 empty response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getFreeBets()).resolves.toBeUndefined();
  });

  test("cashin encodes the bet id path segment and query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.cashin({ betId: "AB 12", cashInValue: 20.5, cashinBetDelayId: "GGGfffEEE" });
    expect(result).toEqual({ success: true });
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/bets/AB%2012/cashin");
    expect(url.searchParams.get("cashInValue")).toBe("20.5");
    expect(url.searchParams.get("cashinBetDelayId")).toBe("GGGfffEEE");
  });

  test("validateBetslip sends the expanded flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ betslip: [] }));
    const client = new OrchidClient({ fetch });
    await client.validateBetslip({ legs: [{ type: "W", parts: [] }] }, "SGL");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("expanded")).toBe("SGL");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json([{ id: 1, offerName: "x", value: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const freeBets = await client.getFreeBets();
    expect(freeBets).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "20607" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFreeBets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "20607" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ message: "Price changed" }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.placeSingleBet(singleBet)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getFreeBets()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getFreeBets({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/history")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal in the bet id", async () => {
    const { fetch } = mockFetch(() => json({ success: true }));
    const client = new OrchidClient({ fetch });
    await expect(client.cashin({ betId: "../admin", cashInValue: 1, cashinBetDelayId: "x" })).rejects.toThrow(
      "Invalid betId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, apiKey: "bad\r\nX-Injected: 1" });
    await expect(client.getFreeBets()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /bet/complex",
      "POST /bet/single",
      "POST /betslips",
      "GET /freebets",
      "GET /history",
      "PUT /{betId}/cashin",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_free_bets handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: 7, offerName: "Welcome", value: 10 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_free_bets");
    if (!tool) {
      throw new Error("get_free_bets tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":7,\"offerName\":\"Welcome\",\"value\":10}]");
  });

  test("get_bet_history validates required input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("get_bet_history", { dateFrom: "2013-09-25T13:34:20" });
    expect(invalid.isError).toBe(true);
  });

  test("place_single_bet reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ message: "Insufficient funds" }] }, 402));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("place_single_bet", singleBet);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("402:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("cash_in_bet handler issues a PUT with the delay id", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("cash_in_bet", {
      betId: "51097",
      cashInValue: 12.5,
      cashinBetDelayId: "delay-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"success\":true}");
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/bets/51097/cashin");
    expect(url.searchParams.get("cashinBetDelayId")).toBe("delay-1");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
