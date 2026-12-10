import { describe, expect, test } from "bun:test";
import {
  PayoutApiError,
  PayoutServiceClient,
  SDK_ENDPOINTS,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://pal-test.adyen.com/pal/servlet/Payout/v49";

describe("PayoutServiceClient", () => {
  test("payout POSTs JSON to the documented path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "PSP1", resultCode: "Authorised" })
    );
    const client = new PayoutServiceClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.payout({
      merchantAccount: "MerchantECOM",
      reference: "ref-1",
      amount: { currency: "EUR", value: 1000 },
      card: { number: "4111111111111111", expiryMonth: "03", expiryYear: "2030", holderName: "J D" },
    });

    expect(res.pspReference).toBe("PSP1");
    expect(res.resultCode).toBe("Authorised");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/payout`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.merchantAccount).toBe("MerchantECOM");
    expect(sent.reference).toBe("ref-1");
    expect(sent.amount).toEqual({ currency: "EUR", value: 1000 });
  });

  test("confirmThirdParty and declineThirdParty hit their own paths", async () => {
    const { fetch, calls } = mockFetch((call) =>
      json({ pspReference: "PSP2", response: call.url.endsWith("confirmThirdParty") ? "payout-confirm-received" : "payout-decline-received" })
    );
    const client = new PayoutServiceClient({ fetch });

    const confirmed = await client.confirmThirdParty({
      merchantAccount: "MerchantECOM",
      originalReference: "ORIG1",
    });
    const declined = await client.declineThirdParty({
      merchantAccount: "MerchantECOM",
      originalReference: "ORIG1",
    });

    expect(confirmed.response).toBe("payout-confirm-received");
    expect(declined.response).toBe("payout-decline-received");
    expect(calls.map((c) => c.url)).toEqual([
      `${BASE}/confirmThirdParty`,
      `${BASE}/declineThirdParty`,
    ]);
  });

  test("storeDetail returns the recurring detail reference", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "PSP3", recurringDetailReference: "RD1", resultCode: "Success" })
    );
    const client = new PayoutServiceClient({ fetch });

    const res = await client.storeDetail({
      merchantAccount: "MerchantECOM",
      shopperEmail: "shopper@example.com",
      shopperReference: "SHOP1",
      recurring: { contract: "PAYOUT" },
      dateOfBirth: "1990-01-01",
      nationality: "NL",
      entityType: "NaturalPerson",
      bank: { iban: "NL13TEST0123456789", ownerName: "A Tester" },
    });

    expect(res.recurringDetailReference).toBe("RD1");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/storeDetail`);
  });

  test("storeDetailAndSubmitThirdParty and submitThirdParty send their payloads", async () => {
    const { fetch, calls } = mockFetch((call) =>
      json({
        pspReference: call.url.endsWith("submitThirdParty") ? "PSP5" : "PSP4",
        resultCode: "payout-submit-received",
      })
    );
    const client = new PayoutServiceClient({ fetch });

    const stored = await client.storeDetailAndSubmitThirdParty({
      merchantAccount: "MerchantECOM",
      shopperEmail: "shopper@example.com",
      shopperReference: "SHOP1",
      recurring: { contract: "PAYOUT" },
      dateOfBirth: "1990-01-01",
      nationality: "NL",
      entityType: "NaturalPerson",
      reference: "ref-2",
      amount: { currency: "EUR", value: 500 },
    });
    const submitted = await client.submitThirdParty({
      merchantAccount: "MerchantECOM",
      reference: "ref-3",
      amount: { currency: "EUR", value: 500 },
      shopperEmail: "shopper@example.com",
      shopperReference: "SHOP1",
      recurring: { contract: "PAYOUT" },
      selectedRecurringDetailReference: "RD1",
    });

    expect(stored.pspReference).toBe("PSP4");
    expect(submitted.pspReference).toBe("PSP5");
    expect(calls.map((c) => c.url)).toEqual([
      `${BASE}/storeDetailAndSubmitThirdParty`,
      `${BASE}/submitThirdParty`,
    ]);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      return json({ pspReference: "PSP6", response: "ok" });
    });
    const client = new PayoutServiceClient({ fetch, maxRetries: 2 });

    const res = await client.confirmThirdParty({
      merchantAccount: "MerchantECOM",
      originalReference: "ORIG1",
    });

    expect(res.response).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("throws PayoutApiError with body on non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "702", status: 400 }, 400));
    const client = new PayoutServiceClient({ fetch });

    let caught: unknown;
    try {
      await client.payout({
        merchantAccount: "MerchantECOM",
        reference: "ref-1",
        amount: { currency: "EUR", value: 1000 },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PayoutApiError);
    const apiError = caught as PayoutApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).errorCode).toBe("702");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new PayoutServiceClient({ fetch, maxRetries: 1 });

    await expect(
      client.submitThirdParty({
        merchantAccount: "MerchantECOM",
        reference: "ref-3",
        amount: { currency: "EUR", value: 500 },
        shopperEmail: "shopper@example.com",
        shopperReference: "SHOP1",
        recurring: { contract: "PAYOUT" },
        selectedRecurringDetailReference: "RD1",
      })
    ).rejects.toBeInstanceOf(PayoutApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new PayoutServiceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.declineThirdParty({ merchantAccount: "MerchantECOM", originalReference: "ORIG1" })
    ).rejects.toThrow();
  });

  test("buildUrl resolves relative paths against the configured base", () => {
    const client = new PayoutServiceClient({ baseUrl: "https://example.test/payout/v49" });
    expect(client.buildUrl("/payout")).toBe("https://example.test/payout/v49/payout");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 6 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const payout = findTool("payout");
    expect(payout).toBeDefined();
    expect(payout?.inputSchema.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(
      payout?.inputSchema.safeParse({
        merchantAccount: "M",
        reference: "r",
        amount: { currency: "EUR", value: 1 },
      }).success
    ).toBe(true);
    expect(findTool("submitThirdParty")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ pspReference: "PSP7", response: "ok" }));
    const client = new PayoutServiceClient({ fetch });

    const res = await callTool(
      "confirmThirdParty",
      { merchantAccount: "MerchantECOM", originalReference: "ORIG1" },
      client
    );

    expect((res as JsonObject).pspReference).toBe("PSP7");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/confirmThirdParty`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PayoutServiceClient({ fetch });

    await expect(callTool("storeDetail", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
