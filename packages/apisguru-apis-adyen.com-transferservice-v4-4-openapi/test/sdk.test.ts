import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TransferServiceClient,
  TransferServiceError,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  findTool,
  getGrantByIdInput,
  getTransactionByIdInput,
  getTransactionsInput,
  postGrantsInput,
  returnTransferInput,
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

function firstCall(captured: Captured[]): Captured {
  const call = captured[0];
  if (!call) throw new Error("expected one captured request");
  return call;
}

function findToolIn(tools: ReturnType<typeof createMcpTools>, name: string): ReturnType<typeof createMcpTools>[number] {
  const tool = tools.find((t) => t.name === name);
  if (!tool) throw new Error(`tool missing: ${name}`);
  return tool;
}

const SPEC_ENDPOINTS = [
  { method: "GET", path: "/grants", operationId: "get-grants" },
  { method: "POST", path: "/grants", operationId: "post-grants" },
  { method: "GET", path: "/grants/{id}", operationId: "get-grants-id" },
  { method: "GET", path: "/transactions", operationId: "get-transactions" },
  { method: "GET", path: "/transactions/{id}", operationId: "get-transactions-id" },
  { method: "POST", path: "/transfers", operationId: "post-transfers" },
  {
    method: "POST",
    path: "/transfers/{transferId}/returns",
    operationId: "post-transfers-transferId-returns",
  },
];

const sampleGrant = {
  balances: { currency: "EUR", fee: 120000, principal: 1000000, total: 1120000 },
  grantAccountId: "CG00000000000000000000001",
  grantOfferId: "0000000000000001",
  id: "GR00000000000000000000001",
  status: "Pending" as const,
};

const sampleTransaction = {
  accountHolder: { id: "AH00000000000000000000001" },
  amount: { currency: "EUR", value: 9887 },
  balanceAccount: { id: "BAB8B2C3D4E5F6G7H8D9J6GD4" },
  balancePlatform: "YOUR_BALANCE_PLATFORM",
  bookingDate: "2022-03-14T12:01:00+01:00",
  id: "IZK7C25U7DYVX03Y",
  status: "booked" as const,
  transfer: { id: "48TYZO5ZVURJ2FCW", reference: "my-reference" },
  valueDate: "2022-03-14T12:01:00+01:00",
};

const sampleTransfer = {
  amount: { currency: "EUR", value: 110000 },
  category: "internal" as const,
  counterparty: { balanceAccountId: "BA32272223222B5LPRFDW7J9G" },
  id: "1W1UG35U8A9J5ZLG",
  status: "authorised",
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

describe("TransferServiceClient", () => {
  test("getGrants issues a GET to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ grants: [sampleGrant] }), captured),
    });
    const result = await client.getGrants({ counterpartyAccountHolderId: "AH00000000000000000000001" });
    expect(result.grants.length).toBe(1);
    expect(result.grants[0]?.id).toBe("GR00000000000000000000001");
    const call = firstCall(captured);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/grants?counterpartyAccountHolderId=AH00000000000000000000001`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.body).toBeUndefined();
  });

  test("getGrants omits the query string when no filter is supplied", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse({ grants: [] }), captured) });
    await client.getGrants();
    expect(firstCall(captured).url).toBe(`${DEFAULT_BASE_URL}/grants`);
  });

  test("postGrants sends a JSON body and honours basic auth and a custom base URL", async () => {
    const captured: Captured[] = [];
    const client = new TransferServiceClient({
      baseUrl: "https://example.test/btl/v4/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse(sampleGrant), captured),
    });
    const result = await client.postGrants({
      counterparty: { accountHolderId: "AH1", balanceAccountId: "BA1" },
      grantAccountId: "CG1",
      grantOfferId: "OFFER1",
    });
    expect(result.status).toBe("Pending");
    const call = firstCall(captured);
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://example.test/btl/v4/grants");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      counterparty: { accountHolderId: "AH1", balanceAccountId: "BA1" },
      grantAccountId: "CG1",
      grantOfferId: "OFFER1",
    });
  });

  test("getGrantById encodes the path parameter", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse(sampleGrant), captured) });
    await client.getGrantById("GR/0001 x");
    const call = firstCall(captured);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/grants/GR%2F0001%20x`);
  });

  test("getTransactions serializes every supported query parameter", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse({ data: [] }), captured) });
    await client.getTransactions({
      balancePlatform: "BP1",
      paymentInstrumentId: "PI1",
      accountHolderId: "AH1",
      balanceAccountId: "BA1",
      cursor: "CUR1",
      createdSince: "2022-03-11T00:00:00Z",
      createdUntil: "2022-03-21T00:00:00Z",
      limit: 3,
    });
    const url = new URL(firstCall(captured).url);
    expect(url.origin + url.pathname).toBe(`${DEFAULT_BASE_URL}/transactions`);
    expect(url.searchParams.get("balancePlatform")).toBe("BP1");
    expect(url.searchParams.get("paymentInstrumentId")).toBe("PI1");
    expect(url.searchParams.get("accountHolderId")).toBe("AH1");
    expect(url.searchParams.get("balanceAccountId")).toBe("BA1");
    expect(url.searchParams.get("cursor")).toBe("CUR1");
    expect(url.searchParams.get("createdSince")).toBe("2022-03-11T00:00:00Z");
    expect(url.searchParams.get("createdUntil")).toBe("2022-03-21T00:00:00Z");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("getTransactionById targets the transaction path", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse(sampleTransaction), captured) });
    const result = await client.getTransactionById("IZK7C25U7DYVX03Y");
    expect(result.id).toBe("IZK7C25U7DYVX03Y");
    expect(firstCall(captured).url).toBe(`${DEFAULT_BASE_URL}/transactions/IZK7C25U7DYVX03Y`);
  });

  test("transferFunds posts the body and forwards the WWW-Authenticate header", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse(sampleTransfer), captured) });
    await client.transferFunds(
      {
        amount: { currency: "EUR", value: 10000 },
        balanceAccountId: "BA1",
        category: "internal",
        counterparty: { balanceAccountId: "BA2" },
        reference: "REF1",
      },
      { wwwAuthenticate: 'SCA realm="Transfer"' }
    );
    const call = firstCall(captured);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/transfers`);
    expect(call.headers.get("WWW-Authenticate")).toBe('SCA realm="Transfer"');
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 10000 },
      balanceAccountId: "BA1",
      category: "internal",
      counterparty: { balanceAccountId: "BA2" },
      reference: "REF1",
    });
  });

  test("transferFunds omits the SCA header when not provided", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse(sampleTransfer), captured) });
    await client.transferFunds({
      amount: { currency: "USD", value: 500 },
      category: "bank",
      counterparty: { transferInstrumentId: "SE123" },
      priority: "regular",
    });
    const call = firstCall(captured);
    expect(call.headers.get("WWW-Authenticate")).toBeNull();
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "USD", value: 500 },
      category: "bank",
      counterparty: { transferInstrumentId: "SE123" },
      priority: "regular",
    });
  });

  test("returnTransfer posts to the nested returns path", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ id: "RT1", status: "Authorised" }), captured),
    });
    const result = await client.returnTransfer("TR/1", {
      amount: { currency: "EUR", value: 500 },
      reference: "RETURN1",
    });
    expect(result.status).toBe("Authorised");
    const call = firstCall(captured);
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/transfers/TR%2F1/returns`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 500 },
      reference: "RETURN1",
    });
  });

  test("accepts a 202 accepted response for transfer creation", async () => {
    const client = createClient({ fetch: mockFetch(() => jsonResponse(sampleTransfer, 202)) });
    const result = await client.transferFunds({
      amount: { currency: "EUR", value: 1 },
      category: "internal",
      counterparty: { balanceAccountId: "BA2" },
    });
    expect(result.id).toBe("1W1UG35U8A9J5ZLG");
  });

  test("throws TransferServiceError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() =>
        jsonResponse(
          { detail: "bad", errorCode: "000", status: 400, title: "Bad Request", type: "https://docs/400" },
          400
        )
      ),
    });
    const error = await client.getGrants().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransferServiceError);
    const err = error as TransferServiceError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("000");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ title: "rate limited" }, 429, { "Retry-After": "0" }) : jsonResponse({ grants: [] }),
        captured
      ),
    });
    const result = await client.getGrants();
    expect(result.grants).toEqual([]);
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ title: "bad gateway" }, 502), captured),
    });
    const error = await client.postGrants({ grantAccountId: "CG1", grantOfferId: "O1" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransferServiceError);
    expect((error as TransferServiceError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getTransactionById("TR1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.getGrants().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransferServiceError);
    expect((error as TransferServiceError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({ apiKey: "key\r\nX-Injected: 1", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getGrants().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransferServiceError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getGrants().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransferServiceError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("getGrants handler validates input and forwards the filter", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ grants: [sampleGrant] }), captured) });
    const tool = findToolIn(tools, "getGrants");
    const result = (await tool.handler({ counterpartyAccountHolderId: "AH1" })) as { grants: unknown[] };
    expect(result.grants.length).toBe(1);
    expect(firstCall(captured).url).toContain("counterpartyAccountHolderId=AH1");
  });

  test("getTransactions handler forwards every query field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ data: [] }), captured) });
    const tool = findToolIn(tools, "getTransactions");
    await tool.handler({
      balanceAccountId: "BA1",
      createdSince: "2022-03-11T00:00:00Z",
      createdUntil: "2022-03-21T00:00:00Z",
      limit: 10,
    });
    const url = new URL(firstCall(captured).url);
    expect(url.searchParams.get("balanceAccountId")).toBe("BA1");
    expect(url.searchParams.get("createdSince")).toBe("2022-03-11T00:00:00Z");
    expect(url.searchParams.get("createdUntil")).toBe("2022-03-21T00:00:00Z");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.has("cursor")).toBe(false);
  });

  test("transferFunds handler forwards the body and the SCA header", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(sampleTransfer), captured) });
    const tool = findToolIn(tools, "transferFunds");
    await tool.handler({
      amount: { currency: "EUR", value: 80000 },
      category: "bank",
      counterparty: { transferInstrumentId: "SE123" },
      priority: "regular",
      wwwAuthenticate: 'SCA realm="Transfer"',
    });
    const call = firstCall(captured);
    expect(call.headers.get("WWW-Authenticate")).toBe('SCA realm="Transfer"');
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 80000 },
      category: "bank",
      counterparty: { transferInstrumentId: "SE123" },
      priority: "regular",
    });
  });

  test("transferFunds handler accepts a nested bank account counterparty", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(sampleTransfer), captured) });
    const tool = findToolIn(tools, "transferFunds");
    await tool.handler({
      amount: { currency: "EUR", value: 110000 },
      category: "bank",
      counterparty: {
        bankAccount: {
          accountHolder: { fullName: "A. Klaassen" },
          accountIdentification: { iban: "NL91ABNA0417164300", type: "iban" },
        },
      },
    });
    const body = JSON.parse(firstCall(captured).body ?? "{}");
    expect(body.counterparty.bankAccount.accountIdentification.iban).toBe("NL91ABNA0417164300");
  });

  test("returnTransfer handler resolves the transfer id into the path", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ id: "RT1", status: "Declined" }), captured),
    });
    const tool = findToolIn(tools, "returnTransfer");
    const result = (await tool.handler({ amount: { currency: "EUR", value: 100 }, transferId: "TR1" })) as {
      status?: string;
    };
    expect(result.status).toBe("Declined");
    expect(firstCall(captured).url).toBe(`${DEFAULT_BASE_URL}/transfers/TR1/returns`);
  });

  test("getTransactionById handler resolves the id into the request path", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(sampleTransaction), captured) });
    const tool = findToolIn(tools, "getTransactionById");
    const result = (await tool.handler({ id: "TX1" })) as { id: string };
    expect(result.id).toBe("IZK7C25U7DYVX03Y");
    expect(firstCall(captured).url).toBe(`${DEFAULT_BASE_URL}/transactions/TX1`);
  });

  test("getGrantById and postGrants handlers hit their endpoints", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(sampleGrant), captured) });
    await findToolIn(tools, "getGrantById").handler({ id: "GR1" });
    await findToolIn(tools, "postGrants").handler({ grantAccountId: "CG1", grantOfferId: "OFFER1" });
    expect(captured.length).toBe(2);
    expect(captured[0]?.url).toBe(`${DEFAULT_BASE_URL}/grants/GR1`);
    expect(captured[1]?.method).toBe("POST");
    expect(JSON.parse(captured[1]?.body ?? "{}")).toEqual({ grantAccountId: "CG1", grantOfferId: "OFFER1" });
  });

  test("tool schemas validate input before any HTTP call", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({}), captured) });
    const error = await findToolIn(tools, "getGrantById").handler({}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(captured.length).toBe(0);
  });

  test("tool output schemas accept the documented response shapes", () => {
    const grantsTool = findTool("getGrants");
    const transactionsTool = findTool("getTransactions");
    const transfersTool = findTool("transferFunds");
    const returnsTool = findTool("returnTransfer");
    if (!grantsTool || !transactionsTool || !transfersTool || !returnsTool) throw new Error("tool missing");
    expect(grantsTool.outputSchema.safeParse({ grants: [sampleGrant] }).success).toBe(true);
    expect(grantsTool.outputSchema.safeParse({ grants: [{ id: "only-id" }] }).success).toBe(false);
    expect(transactionsTool.outputSchema.safeParse({ data: [sampleTransaction] }).success).toBe(true);
    expect(transfersTool.outputSchema.safeParse(sampleTransfer).success).toBe(true);
    expect(returnsTool.outputSchema.safeParse({ id: "RT1", status: "Authorised" }).success).toBe(true);
    expect(
      grantsTool.errorSchema.safeParse({
        detail: "bad",
        errorCode: "000",
        status: 400,
        title: "Bad Request",
        type: "https://docs/400",
      }).success
    ).toBe(true);
    expect(transfersTool.errorSchema.safeParse({ errorCode: "905", status: 401 }).success).toBe(true);
  });

  test("strict input schemas reject unknown keys and missing required fields", () => {
    expect(getTransactionsInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(getTransactionsInput.safeParse({ createdSince: "a", createdUntil: "b" }).success).toBe(true);
    expect(getTransactionsInput.safeParse({ createdSince: "a" }).success).toBe(false);
    expect(getTransactionsInput.safeParse({ createdSince: "a", createdUntil: "b", limit: 101 }).success).toBe(false);
    expect(postGrantsInput.safeParse({ grantAccountId: "CG1" }).success).toBe(false);
    expect(postGrantsInput.safeParse({ grantAccountId: "CG1", grantOfferId: "O1", extra: 1 }).success).toBe(false);
    expect(postGrantsInput.safeParse({ grantAccountId: "CG1", grantOfferId: "O1" }).success).toBe(true);
    expect(getGrantByIdInput.safeParse({ id: "" }).success).toBe(false);
    expect(getGrantByIdInput.safeParse({ id: "GR1" }).success).toBe(true);
    expect(getTransactionByIdInput.safeParse({ id: "TX1" }).success).toBe(true);
    expect(transferFundsInput.safeParse({ category: "bank" }).success).toBe(false);
    expect(
      transferFundsInput.safeParse({
        amount: { currency: "EUR", value: 1 },
        category: "bank",
        counterparty: { balanceAccountId: "BA1" },
      }).success
    ).toBe(true);
    expect(returnTransferInput.safeParse({ transferId: "TR1" }).success).toBe(false);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(7);
    expect(findTool("returnTransfer")?.path).toBe("/transfers/{transferId}/returns");
    expect(findTool("missing")).toBeUndefined();
  });
});
