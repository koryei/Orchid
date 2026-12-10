import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const AUTH = { apiKey: "a".repeat(24), apiSecret: "b".repeat(24), apiTicket: `TGT-${"c".repeat(40)}` };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /account",
      "GET /account/balance",
      "POST /account/flags",
      "GET /account/payments",
      "GET /account/plusCard",
      "POST /account/plusCard/lostStolen",
      "POST /account/plusCard/phone/{oldPhoneNumber}",
      "POST /account/plusCard/pin",
      "PUT /account/plusCard/pin",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(9);
  });
});

describe("OrchidClient", () => {
  test("getDetails hits /account with auth headers and field selection", async () => {
    const payload = { status: "A", accountNum: "78041SJ", firstName: "Wha", lastName: "Pee" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, ...AUTH });
    const details = await client.getDetails({ fields: ["nif", "lastLogin"], territory: "IT" });

    expect(details.accountNum).toBe("78041SJ");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://sandbox.whapi.com");
    expect(url.pathname).toBe("/v2/accounts/account");
    expect(url.searchParams.get("fields")).toBe("nif,lastLogin");
    expect(url.searchParams.get("territory")).toBe("IT");
    expect(call.headers.get("apiKey")).toBe(AUTH.apiKey);
    expect(call.headers.get("apiSecret")).toBe(AUTH.apiSecret);
    expect(call.headers.get("apiTicket")).toBe(AUTH.apiTicket);
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("getBalance decodes numeric funds and forwards include/exclude lists", async () => {
    const balance = { currencyCode: "GBP", balance: 234.23, availableFunds: 234.23, withdrawableFunds: 234.23 };
    const { fetch, calls } = mockFetch(() => json(balance));
    const client = createClient({ fetch });
    const result = await client.getBalance({ include: ["availableFunds"], exclude: ["withdrawableFunds"] });

    expect(result.balance).toBe(234.23);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/accounts/account/balance");
    expect(url.searchParams.get("include")).toBe("availableFunds");
    expect(url.searchParams.get("exclude")).toBe("withdrawableFunds");
  });

  test("setAccountFlags posts the flag array and apiCountryCode header", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "e0dX/YhYaRax7aI0" }));
    const client = new OrchidClient({ fetch });
    const result = await client.setAccountFlags({
      flags: [{ flagName: "selfExcluded", flagValue: "true", flagReason: "request" }],
      apiCountryCode: "ES",
    });

    expect(result.token).toBe("e0dX/YhYaRax7aI0");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe("/v2/accounts/account/flags");
    expect(call.headers.get("apiCountryCode")).toBe("ES");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "null")).toEqual([
      { flagName: "selfExcluded", flagValue: "true", flagReason: "request" },
    ]);
  });

  test("getPayments forwards pagination, date range, sort and transaction filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ payments: [{ id: "277", amount: 20.56, action: "D" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getPayments({
      page: 2,
      pageSize: 15,
      dateFrom: "2013-09-25T13:34:20",
      dateTo: "2013-09-26T13:34:20",
      sort: "date,desc",
      transactionType: "W",
    });

    expect(result.payments?.[0]?.id).toBe("277");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("15");
    expect(url.searchParams.get("dateFrom")).toBe("2013-09-25T13:34:20");
    expect(url.searchParams.get("dateTo")).toBe("2013-09-26T13:34:20");
    expect(url.searchParams.get("sort")).toBe("date,desc");
    expect(url.searchParams.get("transactionType")).toBe("W");
  });

  test("getPlusCardDetails decodes the nested card, pin and retail blocks", async () => {
    const payload = {
      card: { blocked: false, cardNumber: "1234123412341234" },
      phone: { phoneNumber: "09876543210" },
      pin: { blocked: false, attemptsRemaining: 2 },
      onlineAccount: { onlineAccountNumber: "DF412323", name: "George Bernard Shaw" },
      retailAccount: { selfExcluded: true },
    };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const details = await client.getPlusCardDetails();

    expect(details.pin?.attemptsRemaining).toBe(2);
    expect(details.retailAccount?.selfExcluded).toBe(true);
  });

  test("setLostStolen treats a 204 empty response as success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.setLostStolen()).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/accounts/account/plusCard/lostStolen");
  });

  test("setPhoneNumber encodes the path parameter and sends the new number", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.setPhoneNumber("+44 7870/818838", { phoneNumber: "09876543210" });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(new URL(call.url).pathname).toBe("/v2/accounts/account/plusCard/phone/%2B44%207870%2F818838");
    expect(JSON.parse(call.body ?? "null")).toEqual({ phoneNumber: "09876543210" });
  });

  test("setPin and updatePin use POST and PUT on the same path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? new Response(null, { status: 204 }) : new Response(null, { status: 201 })
    );
    const client = new OrchidClient({ fetch });
    await client.setPin({ pin: 1234 });
    await client.updatePin({ pin: 4321 });
    expect(calls.map((c) => c.method)).toEqual(["POST", "PUT"]);
    expect(calls.every((c) => new URL(c.url).pathname === "/v2/accounts/account/plusCard/pin")).toBe(true);
    expect(calls.map((c) => JSON.parse(c.body ?? "null"))).toEqual([{ pin: 1234 }, { pin: 4321 }]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: "000000" }] }, 429, { "Retry-After": "0" }) : json({ balance: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBalance()).resolves.toEqual({ balance: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the error envelope", async () => {
    const body = { errors: [{ code: "10003", message: "Resource Not Found", field: "token" }] };
    const { fetch, calls } = mockFetch(() => json(body, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPayments().catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "000000" }] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDetails()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBalance()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDetails({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/account")).toThrow("Unsupported protocol");

    const { fetch, calls } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(injected.getDetails()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.setPhoneNumber("..")).toThrow("Invalid path parameter");
    expect(() => client.setPhoneNumber("   ")).toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account_balance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ currencyCode: "GBP", balance: 10.5 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_account_balance");
    if (!tool) throw new Error("get_account_balance tool missing");

    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"currencyCode\":\"GBP\",\"balance\":10.5}");
  });

  test("set_account_flags validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "000000" }] }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalid = await server.callTool("set_account_flags", { flags: [] });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("set_account_flags", {
      flags: [{ flagName: "pocf", flagValue: "true" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("set_plus_card_lost_stolen returns OK on an empty 204 body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "set_plus_card_lost_stolen");
    if (!tool) throw new Error("set_plus_card_lost_stolen tool missing");
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
