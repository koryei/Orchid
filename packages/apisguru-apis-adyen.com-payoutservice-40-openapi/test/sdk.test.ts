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

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://pal-test.adyen.com/pal/servlet/Payout/v40";

describe("PayoutServiceClient", () => {
  test("payout POSTs JSON to /payout with configured headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "991617894325358C", resultCode: "Authorised" })
    );
    const client = new PayoutServiceClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.payout({
      merchantAccount: "MerchantAccount",
      reference: "P9999999999999999",
      amount: { currency: "USD", value: 2500 },
      card: { number: "4111111111111111", expiryMonth: "03", expiryYear: "2030" },
    });

    expect(res.resultCode).toBe("Authorised");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/payout`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.reference).toBe("P9999999999999999");
    expect((sent.amount as JsonObject).value).toBe(2500);
  });

  test("storeDetail returns the parsed response body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        pspReference: "991617894326362D",
        recurringDetailReference: "9916178936754752",
        resultCode: "Success",
      })
    );
    const client = new PayoutServiceClient({ fetch });

    const res = await client.storeDetail({
      merchantAccount: "MerchantAccount",
      shopperEmail: "shopper@email.com",
      shopperReference: "SHOPPER1",
      recurring: { contract: "PAYOUT" },
      dateOfBirth: "1990-01-01",
      nationality: "NL",
      entityType: "Company",
      bank: { iban: "NL32ABNA0515071439", ownerName: "Adyen" },
    });

    expect(res.recurringDetailReference).toBe("9916178936754752");
    expect(res.resultCode).toBe("Success");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/storeDetail`);
  });

  test("confirmThirdParty and declineThirdParty hit their own paths", async () => {
    const { fetch, calls } = mockFetch((call) =>
      json({
        pspReference: call.url.endsWith("/confirmThirdParty") ? "PSP-C" : "PSP-D",
        response: call.url.endsWith("/confirmThirdParty")
          ? "[payout-confirm-received]"
          : "[payout-decline-received]",
      })
    );
    const client = new PayoutServiceClient({ fetch });

    const confirmed = await client.confirmThirdParty({
      merchantAccount: "MerchantAccount",
      originalReference: "9913140798220028",
    });
    const declined = await client.declineThirdParty({
      merchantAccount: "MerchantAccount",
      originalReference: "9913140798220028",
    });

    expect(confirmed.pspReference).toBe("PSP-C");
    expect(declined.pspReference).toBe("PSP-D");
    expect(calls.map((c) => c.url)).toEqual([
      `${BASE}/confirmThirdParty`,
      `${BASE}/declineThirdParty`,
    ]);
  });

  test("storeDetailAndSubmitThirdParty and submitThirdParty round-trip typed payloads", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "PSP-1", resultCode: "payout-submit-received" })
    );
    const client = new PayoutServiceClient({ fetch });

    const stored = await client.storeDetailAndSubmitThirdParty({
      merchantAccount: "MerchantAccount",
      shopperEmail: "s.hopper@test.com",
      shopperReference: "SHOPPER1",
      recurring: { contract: "PAYOUT" },
      dateOfBirth: "1990-01-01",
      nationality: "NL",
      entityType: "Company",
      reference: "Your Reference",
      amount: { currency: "EUR", value: 2000 },
    });
    const submitted = await client.submitThirdParty({
      merchantAccount: "MerchantAccount",
      reference: "PayoutPayment-0001",
      amount: { currency: "EUR", value: 1000 },
      shopperEmail: "shopper@email.com",
      shopperReference: "SHOPPER1",
      recurring: { contract: "PAYOUT" },
      selectedRecurringDetailReference: "LATEST",
    });

    expect(stored.pspReference).toBe("PSP-1");
    expect(submitted.resultCode).toBe("payout-submit-received");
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
      return json({ pspReference: "PSP-2", resultCode: "Received" });
    });
    const client = new PayoutServiceClient({ fetch, maxRetries: 2 });

    const res = await client.payout({
      merchantAccount: "MerchantAccount",
      reference: "REF",
      amount: { currency: "EUR", value: 100 },
    });

    expect(res.resultCode).toBe("Received");
    expect(calls).toHaveLength(2);
  });

  test("throws PayoutApiError with body on non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errorCode: "702", errorType: "validation", message: "Unexpected input", status: 400 }, 400)
    );
    const client = new PayoutServiceClient({ fetch });

    let caught: unknown;
    try {
      await client.storeDetail({
        merchantAccount: "MerchantAccount",
        shopperEmail: "shopper@email.com",
        shopperReference: "SHOPPER1",
        recurring: { contract: "PAYOUT" },
        dateOfBirth: "1990-01-01",
        nationality: "NL",
        entityType: "Company",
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
        merchantAccount: "MerchantAccount",
        reference: "REF",
        amount: { currency: "EUR", value: 100 },
        shopperEmail: "shopper@email.com",
        shopperReference: "SHOPPER1",
        recurring: { contract: "PAYOUT" },
        selectedRecurringDetailReference: "LATEST",
      })
    ).rejects.toBeInstanceOf(PayoutApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const stalled = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(stalled);
    const client = new PayoutServiceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.declineThirdParty({ merchantAccount: "MerchantAccount", originalReference: "REF" })
    ).rejects.toThrow();
  });

  test("buildUrl resolves paths against the configured base URL", () => {
    const client = new PayoutServiceClient({ baseUrl: "https://example.test/v40" });
    expect(client.buildUrl("/payout")).toBe("https://example.test/v40/payout");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 6 unique POST operations matching the OpenAPI spec", () => {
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
    const confirm = findTool("confirmThirdParty");
    expect(confirm).toBeDefined();
    expect(confirm?.inputSchema.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(
      confirm?.inputSchema.safeParse({ merchantAccount: "M", originalReference: "R" }).success
    ).toBe(true);
    expect(findTool("payout")?.inputSchema.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "PSP-3", response: "[payout-confirm-received]" })
    );
    const client = new PayoutServiceClient({ fetch });

    const res = await callTool(
      "confirmThirdParty",
      { merchantAccount: "MerchantAccount", originalReference: "9913140798220028" },
      client
    );

    expect((res as JsonObject).pspReference).toBe("PSP-3");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/confirmThirdParty`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PayoutServiceClient({ fetch });

    await expect(callTool("submitThirdParty", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
