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
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const AUTH = { FId: "999999", UserToken: "mh3WonUm5xmE" } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /activatestatementcreditoffer",
      "GET /matchedoffers",
      "GET /offerdetails",
      "GET /redeemedoffers",
      "GET /statementcreditactivationdetail",
      "POST /userfeedback",
      "GET /usersavings",
      "GET /usertoken",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getUserToken sends FId and AuthInfo to /usertoken", async () => {
    const { fetch, calls } = mockFetch(() => json({ Response: { UserToken: { Token: "abc" } } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getUserToken({ FId: "999999", AuthInfo: "encrypted-blob" });
    expect(result).toEqual({ Response: { UserToken: { Token: "abc" } } });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.mastercard.com");
    expect(url.pathname).toBe("/plo/v1/usertoken");
    expect(url.searchParams.get("FId")).toBe("999999");
    expect(url.searchParams.get("AuthInfo")).toBe("encrypted-blob");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMatchedOffers forwards every optional filter as query params", async () => {
    const body = { Response: { TotalCount: 8, CurrentPage: 1, ItemsPerPage: 1, NumberOfPages: 1 } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = createClient({ fetch });
    const result = await client.getMatchedOffers({
      ...AUTH,
      Lang: "en_US",
      MerchantName: "Example.com",
      Category: "DEPARTMENTSTORE",
      OfferType: "POSTPAIDCREDIT",
      PageNumber: 2,
      ItemsPerPage: 25,
    });
    expect(result).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/plo/v1/matchedoffers");
    expect(url.searchParams.get("FId")).toBe("999999");
    expect(url.searchParams.get("UserToken")).toBe("mh3WonUm5xmE");
    expect(url.searchParams.get("Lang")).toBe("en_US");
    expect(url.searchParams.get("MerchantName")).toBe("Example.com");
    expect(url.searchParams.get("Category")).toBe("DEPARTMENTSTORE");
    expect(url.searchParams.get("OfferType")).toBe("POSTPAIDCREDIT");
    expect(url.searchParams.get("PageNumber")).toBe("2");
    expect(url.searchParams.get("ItemsPerPage")).toBe("25");
  });

  test("omits undefined optional query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ Response: {} }));
    const client = new OrchidClient({ fetch });
    await client.getRedeemedOffers({ ...AUTH });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/plo/v1/redeemedoffers");
    expect(url.searchParams.has("Lang")).toBe(false);
    expect(url.searchParams.has("PageNumber")).toBe(false);
    expect(url.searchParams.has("ItemsPerPage")).toBe(false);
  });

  test("POST endpoints send the documented query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Response: { Status: { Code: "600" } } }));
    const client = new OrchidClient({ fetch });
    await client.activateStatementCreditOffer({ ...AUTH, OfferId: "c7dcfca7" });
    await client.submitUserFeedback({ ...AUTH, OfferId: "d82e1e7c", Feedback: 1 });
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    const activate = new URL(calls[0]?.url ?? "");
    expect(activate.pathname).toBe("/plo/v1/activatestatementcreditoffer");
    expect(activate.searchParams.get("OfferId")).toBe("c7dcfca7");
    const feedback = new URL(calls[1]?.url ?? "");
    expect(feedback.pathname).toBe("/plo/v1/userfeedback");
    expect(feedback.searchParams.get("Feedback")).toBe("1");
  });

  test("getOfferDetails, getStatementCreditActivationDetail and getUserSavings hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ Response: {} }));
    const client = new OrchidClient({ fetch });
    await client.getOfferDetails({ ...AUTH, OfferId: "c7dcfca7" });
    await client.getStatementCreditActivationDetail({ ...AUTH, ActivationId: "TRU_1000136" });
    await client.getUserSavings({ ...AUTH });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/plo/v1/offerdetails",
      "/plo/v1/statementcreditactivationdetail",
      "/plo/v1/usersavings",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("ActivationId")).toBe("TRU_1000136");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Errors: {} }, 429, { "Retry-After": "0" }) : json({ Response: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUserSavings({ ...AUTH })).resolves.toEqual({ Response: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMatchedOffers({ ...AUTH }).catch((err: unknown) => err);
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
    await expect(client.getUserSavings({ ...AUTH })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRedeemedOffers({ ...AUTH })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUserSavings({ ...AUTH }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/usersavings")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ Response: {} }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });
    await expect(client.getUserSavings({ ...AUTH })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool schemas reject missing required parameters", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ FId: "999999" }).success).toBe(false);
    }
  });

  test("get_user_token handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Response: { UserToken: { Token: "abc" } } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_user_token");
    if (!tool) {
      throw new Error("get_user_token tool missing");
    }
    const result = await tool.handler({ FId: "999999", AuthInfo: "blob" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"Response":{"UserToken":{"Token":"abc"}}}');
  });

  test("get_matched_offers validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_matched_offers", { FId: "999999" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_matched_offers", { ...AUTH });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler executes against a mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ Response: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const inputs: Record<string, unknown> = {
      activate_statement_credit_offer: { ...AUTH, OfferId: "o1" },
      get_matched_offers: { ...AUTH },
      get_offer_details: { ...AUTH, OfferId: "o1" },
      get_redeemed_offers: { ...AUTH },
      get_statement_credit_activation_detail: { ...AUTH, ActivationId: "a1" },
      submit_user_feedback: { ...AUTH, OfferId: "o1", Feedback: 0 },
      get_user_savings: { ...AUTH },
      get_user_token: { FId: "999999", AuthInfo: "blob" },
    };
    for (const tool of server.tools) {
      const result = await server.callTool(tool.name, inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(server.tools.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
