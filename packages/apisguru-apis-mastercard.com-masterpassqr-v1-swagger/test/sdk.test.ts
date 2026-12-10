import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, xmlBody } from "../src/mcp";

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

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("POST /send/#env/v1/partners/{partnerId}/merchant/transfer");
    expect(keys).toContain(
      "POST /send/v1/partners/{partner-id}/transfers/{transfer-id}/transactions/{transaction-id}/reversals"
    );
    expect(keys).toContain(
      "DELETE /send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}"
    );
    expect(keys).toContain(
      "PUT /send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}"
    );
    expect(keys).toContain("POST /send/v1/{partnerId}/digital-account/search");
    expect(new Set(keys).size).toBe(15);
  });
});

describe("OrchidClient", () => {
  test("createMerchantTransfer posts JSON and expands #env plus path params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ merchant_transfer: { id: "mtrn_1", status: "APPROVED" } })
    );
    const client = new OrchidClient({ fetch, env: "sandbox" });
    const result = await client.createMerchantTransfer("ptnr_abc", {
      merchant_transfer: { transfer_reference: "REF123456" },
    });
    expect(result.merchant_transfer?.id).toBe("mtrn_1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.mastercard.com");
    expect(url.pathname).toBe("/send/sandbox/v1/partners/ptnr_abc/merchant/transfer");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"merchant_transfer":{"transfer_reference":"REF123456"}}');
  });

  test("getMerchantTransferByRef sends the ref query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ merchant_transfers: { resource_type: "list", item_count: 1 } })
    );
    const client = createClient({ fetch });
    const result = await client.getMerchantTransferByRef("ptnr_abc", "MTRNREF_2016");
    expect(result.merchant_transfers?.item_count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/send/sandbox/v1/partners/ptnr_abc/merchant/transfers");
    expect(url.searchParams.get("ref")).toBe("MTRNREF_2016");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getMerchantTransferById encodes the transfer id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ merchant_transfer: { id: "mtrn_2" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getMerchantTransferById("ptnr_abc", "mtrn_2");
    expect(result.merchant_transfer?.id).toBe("mtrn_2");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/send/sandbox/v1/partners/ptnr_abc/merchant/transfers/mtrn_2"
    );
  });

  test("createFundingReversal maps hyphenated path params and XML bodies", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("<transfer><status>REVERSED</status></transfer>", {
          status: 200,
          headers: { "Content-Type": "application/xml" },
        })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.createFundingReversal(
      "ptnr_abc",
      "trn_1",
      "txn_1",
      xmlBody(
        "<funding_reversal><reversal_reason>Incorrect Amount</reversal_reason></funding_reversal>"
      )
    );
    expect(result).toBe("<transfer><status>REVERSED</status></transfer>");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/send/v1/partners/ptnr_abc/transfers/trn_1/transactions/txn_1/reversals"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/xml");
  });

  test("notification registry CRUD uses POST, GET, PUT and DELETE verbs", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ accountregistration: { account_registration_reference: "areg_1" } })
    );
    const client = new OrchidClient({ fetch });
    await client.createTransferNotificationRegistration("ptnr_abc", {
      accountregistration: { account_uri: "pan:5299926000000542", notification_partner_id: "ptnr_abc" },
    });
    await client.getTransferNotificationRegistration("ptnr_abc", "areg_1");
    await client.updateTransferNotificationRegistration("ptnr_abc", "areg_1", {
      accountregistration: { account_uri: "pan:5299926000000542", notification_partner_id: "ptnr_abc" },
    });
    await client.deleteTransferNotificationRegistration("ptnr_abc", "areg_1");
    expect(calls.map((call) => call.method).join(",")).toBe("POST,GET,PUT,DELETE");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      "/send/v1/partners/ptnr_abc/notification-registries/areg_1"
    );
  });

  test("digital account operations post the digital_account envelope", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ digital_account: { reference: "ABC_1", account_uri: "raw:558900009012" } })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.createDigitalAccountReferenceNumber("ptnr_abc", {
      digital_account: { reference: "ABC_1", account_uri: "raw:558900009012", account_type: "CREDIT" },
    });
    expect(created.digital_account?.reference).toBe("ABC_1");
    await client.searchDigitalAccountReferenceNumbers("ptnr_abc", {
      digital_account: { reference: "ABC_1", account_uri: "raw:558900009012", account_type: "CREDIT" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/send/v1/ptnr_abc/digital-account");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/send/v1/ptnr_abc/digital-account/search");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ merchant_transfers: { item_count: 0 } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getMerchantTransferByRef("ptnr_abc", "REF123456");
    expect(result.merchant_transfers?.item_count).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createFunding("ptnr_abc", {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(JSON.stringify(error.body)).toBe('{"message":"down"}');
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMerchantTransferById("ptnr_abc", "mtrn_1")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getTransferNotificationRegistration("ptnr_abc", "areg_1", {
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/send/v1/x")).toThrow("Unsupported protocol");
    const ok = new OrchidClient();
    expect(() => ok.buildPath("/send/v1/{partnerId}/digital-account", {})).toThrow(
      "Missing path parameter: partnerId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
  });

  test("get_merchant_transfer_by_ref handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ merchant_transfers: { item_count: 1 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_merchant_transfer_by_ref");
    if (!tool) {
      throw new Error("get_merchant_transfer_by_ref tool missing");
    }
    const result = await tool.handler({ partnerId: "ptnr_abc", ref: "REF123456" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"merchant_transfers":{"item_count":1}}');
  });

  test("create_funding handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_funding", { partnerId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_funding", {
      partnerId: "ptnr_abc",
      fundingTransfer: { amount: "100", currency: "USD" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"funding_transfer":{"amount":"100","currency":"USD"}}');
  });

  test("unknown tools return an error result while listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
    expect(server.name).toBe("apisguru-apis-mastercard.com-masterpassqr-v1-swagger");
  });
});
