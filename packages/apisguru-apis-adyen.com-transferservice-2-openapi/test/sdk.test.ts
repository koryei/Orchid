import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TransfersClient,
  TransfersError,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  findTool,
  getTransactionInput,
  getTransactionsInput,
  transferFundsInput,
} from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS = [
  { method: "GET", path: "/transactions", operationId: "get-transactions" },
  { method: "GET", path: "/transactions/{id}", operationId: "get-transactions-id" },
  { method: "POST", path: "/transfers", operationId: "post-transfers" },
];

const TRANSFER_BODY = {
  amount: { currency: "EUR", value: 10000 },
  balanceAccountId: "BAB8B2C3D4E5F6G7H8D9J6GD4",
  counterparty: { balanceAccountId: "BAB1234567890ABC123456789" },
  description: "Your description",
  reference: "Your internal reference for the transfer",
};

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path, operationId: e.operationId }))).toEqual(
      SPEC_ENDPOINTS
    );
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("TransfersClient", () => {
  test("getTransactions sends every query parameter to the default base URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () =>
          jsonResponse({
            _links: { next: { href: "https://balanceplatform-api-test.adyen.com/btl/v2/transactions?cursor=abc" } },
            data: [{ id: "1VVF0D5U66PIUIVP", status: "booked" }],
          }),
        captured
      ),
    });
    const result = await client.getTransactions({
      balancePlatform: "YOUR_BALANCE_PLATFORM",
      paymentInstrumentId: "PI123",
      accountHolderId: "AHA1B2C3D4E5F6G7H8I9J0",
      balanceAccountId: "BAB8B2C3D4E5F6G7H8D9J6GD4",
      cursor: "S2B-TSAjOkIrYlIlbjdqe0",
      createdSince: "2022-03-11T00:00:00Z",
      createdUntil: "2022-03-21T00:00:00Z",
      limit: 3,
    });
    expect(result.data?.[0]?.id).toBe("1VVF0D5U66PIUIVP");
    expect(result._links?.next?.href).toContain("cursor=abc");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${DEFAULT_BASE_URL}/transactions`);
    expect(url.searchParams.get("balancePlatform")).toBe("YOUR_BALANCE_PLATFORM");
    expect(url.searchParams.get("paymentInstrumentId")).toBe("PI123");
    expect(url.searchParams.get("accountHolderId")).toBe("AHA1B2C3D4E5F6G7H8I9J0");
    expect(url.searchParams.get("balanceAccountId")).toBe("BAB8B2C3D4E5F6G7H8D9J6GD4");
    expect(url.searchParams.get("cursor")).toBe("S2B-TSAjOkIrYlIlbjdqe0");
    expect(url.searchParams.get("createdSince")).toBe("2022-03-11T00:00:00Z");
    expect(url.searchParams.get("createdUntil")).toBe("2022-03-21T00:00:00Z");
    expect(url.searchParams.get("limit")).toBe("3");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
  });

  test("getTransactions omits undefined optional query parameters", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ data: [] }), captured),
    });
    await client.getTransactions({ createdSince: "2022-03-11T00:00:00Z", createdUntil: "2022-03-21T00:00:00Z" });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    const url = new URL(call.url);
    expect([...url.searchParams.keys()].sort()).toEqual(["createdSince", "createdUntil"]);
  });

  test("getTransaction encodes the path parameter and honours a custom base URL with basic auth", async () => {
    const captured: Captured[] = [];
    const client = new TransfersClient({
      baseUrl: "https://example.test/btl/v2/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ id: "IZK7C25U7DYVX03Y", status: "booked" }), captured),
    });
    const result = await client.getTransaction("IZK7 C25U");
    expect(result.id).toBe("IZK7C25U7DYVX03Y");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("GET");
    expect(call.url).toBe("https://example.test/btl/v2/transactions/IZK7%20C25U");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("getTransaction rejects path traversal attempts", async () => {
    const client = createClient({ fetch: mockFetch(() => jsonResponse({})) });
    for (const bad of ["../admin", "a/b", "..", "", "a\\b", "a\u0000b"]) {
      const error = await client.getTransaction(bad).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(TransfersError);
      expect((error as TransfersError).status).toBe(0);
    }
  });

  test("transferFunds posts the JSON body and the SCA header", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () => jsonResponse({ id: "1W1UG35U8A9J5ZLG", status: "authorised", direction: "outgoing", reason: "approved" }),
        captured
      ),
    });
    const result = await client.transferFunds(TRANSFER_BODY, { wwwAuthenticate: 'SCA realm="Transfer"' });
    expect(result.status).toBe("authorised");
    expect(result.reason).toBe("approved");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/transfers`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("WWW-Authenticate")).toBe('SCA realm="Transfer"');
    expect(JSON.parse(call.body ?? "{}")).toEqual(TRANSFER_BODY);
  });

  test("transferFunds accepts a 202 accepted response", async () => {
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ id: "1W1UG35U8A9J5ZLG", status: "received" }, 202)),
    });
    const result = await client.transferFunds(TRANSFER_BODY);
    expect(result.status).toBe("received");
  });

  test("throws TransfersError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(
        () =>
          jsonResponse(
            {
              type: "validation",
              errorCode: "000",
              title: "Validation error",
              detail: "Invalid amount",
              status: 422,
            },
            422
          )
      ),
    });
    const error = await client.transferFunds(TRANSFER_BODY).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransfersError);
    const err = error as TransfersError;
    expect(err.status).toBe(422);
    expect((err.body as { errorCode?: string }).errorCode).toBe("000");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ id: "X", status: "booked" })),
        captured
      ),
    });
    const result = await client.getTransaction("X");
    expect(result.id).toBe("X");
    expect(captured.length).toBe(3);
  });

  test("honours Retry-After on 429 responses", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" })
            : jsonResponse({ id: "Y", status: "booked" }),
        captured
      ),
    });
    const result = await client.getTransaction("Y");
    expect(result.id).toBe("Y");
    expect(captured.length).toBe(2);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.getTransaction("Z").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransfersError);
    expect((error as TransfersError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getTransaction("A").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client.getTransaction("A").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransfersError);
    expect((error as TransfersError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.getTransaction("A").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransfersError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getTransaction("A").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransfersError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("getTransactions handler forwards validated query parameters", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ data: [] }), captured) });
    const tool = tools.find((t) => t.name === "getTransactions");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      balanceAccountId: "BAB8B2C3D4E5F6G7H8D9J6GD4",
      createdSince: "2022-03-11T00:00:00Z",
      createdUntil: "2022-03-21T00:00:00Z",
      limit: 10,
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/btl/v2/transactions");
    expect(url.searchParams.get("balanceAccountId")).toBe("BAB8B2C3D4E5F6G7H8D9J6GD4");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.has("cursor")).toBe(false);
  });

  test("getTransaction handler returns the transaction payload", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ id: "IZK7C25U7DYVX03Y", status: "booked" }), captured) });
    const tool = tools.find((t) => t.name === "getTransaction");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ id: "IZK7C25U7DYVX03Y" })) as { id?: string };
    expect(result.id).toBe("IZK7C25U7DYVX03Y");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(new URL(call.url).pathname).toBe("/btl/v2/transactions/IZK7C25U7DYVX03Y");
  });

  test("transferFunds handler sends only the provided fields", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ id: "1W1UG35U8A9J5ZLG", status: "authorised" }), captured) });
    const tool = tools.find((t) => t.name === "transferFunds");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      amount: { currency: "EUR", value: 110000 },
      counterparty: { bankAccount: { iban: "NL13TEST0123456789", ownerName: { fullName: "A. Klaassen" } } },
      bank: { priority: "regular" },
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 110000 },
      counterparty: { bankAccount: { iban: "NL13TEST0123456789", ownerName: { fullName: "A. Klaassen" } } },
      bank: { priority: "regular" },
    });
    expect(call.headers.has("WWW-Authenticate")).toBe(false);
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(getTransactionsInput.safeParse({}).success).toBe(false);
    expect(
      getTransactionsInput.safeParse({ createdSince: "2022-03-11T00:00:00Z", createdUntil: "2022-03-21T00:00:00Z" }).success
    ).toBe(true);
    expect(
      getTransactionsInput.safeParse({
        createdSince: "2022-03-11T00:00:00Z",
        createdUntil: "2022-03-21T00:00:00Z",
        unexpected: true,
      }).success
    ).toBe(false);
    expect(
      getTransactionsInput.safeParse({
        createdSince: "2022-03-11T00:00:00Z",
        createdUntil: "2022-03-21T00:00:00Z",
        limit: 101,
      }).success
    ).toBe(false);
    expect(getTransactionInput.safeParse({ id: "" }).success).toBe(false);
    expect(getTransactionInput.safeParse({ id: "X" }).success).toBe(true);
    expect(transferFundsInput.safeParse({}).success).toBe(false);
    expect(
      transferFundsInput.safeParse({ amount: { currency: "EUR", value: 1 }, counterparty: {}, bank: { priority: "rocket" } })
        .success
    ).toBe(false);
    expect(
      transferFundsInput.safeParse({
        amount: { currency: "EURO", value: 1 },
        counterparty: {},
      }).success
    ).toBe(false);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(3);
    expect(findTool("getTransaction")?.path).toBe("/transactions/{id}");
    expect(findTool("transferFunds")?.method).toBe("POST");
    expect(findTool("missing")).toBeUndefined();
  });
});
