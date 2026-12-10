import { describe, expect, test } from "bun:test";
import { PayoutApiError, PayoutServiceClient, SDK_ENDPOINTS, type JsonObject } from "../src/client";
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

const BASE = "https://pal-test.adyen.com/pal/servlet/Payout/v46";

const modifyRequest = { merchantAccount: "TestMerchant", originalReference: "PSP123" };

describe("PayoutServiceClient", () => {
  test("payout POSTs JSON to /payout with headers and parsed response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "PSP1", resultCode: "Authorised", authCode: "AUTH" })
    );
    const client = new PayoutServiceClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.payout({
      merchantAccount: "TestMerchant",
      reference: "ref-1",
      amount: { currency: "EUR", value: 1000 },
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
    expect(sent.merchantAccount).toBe("TestMerchant");
    expect(sent.amount).toEqual({ currency: "EUR", value: 1000 });
  });

  test("storeDetail returns the recurring detail reference", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "PSP2", recurringDetailReference: "RD1", resultCode: "Success" })
    );
    const client = new PayoutServiceClient({ fetch });

    const res = await client.storeDetail({
      merchantAccount: "TestMerchant",
      shopperEmail: "shopper@example.com",
      shopperReference: "shopper-1",
      recurring: { contract: "PAYOUT" },
      dateOfBirth: "1990-01-01",
      nationality: "NL",
      entityType: "NaturalPerson",
    });

    expect(res.recurringDetailReference).toBe("RD1");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/storeDetail`);
  });

  test("confirmThirdParty and declineThirdParty hit their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ pspReference: "PSP3", response: "ok" }));
    const client = new PayoutServiceClient({ fetch });

    await client.confirmThirdParty(modifyRequest);
    await client.declineThirdParty(modifyRequest);

    expect(calls.map((call) => call.url)).toEqual([
      `${BASE}/confirmThirdParty`,
      `${BASE}/declineThirdParty`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("storeDetailAndSubmitThirdParty and submitThirdParty reach their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ pspReference: "PSP4", resultCode: "Received" }));
    const client = new PayoutServiceClient({ fetch });

    await client.storeDetailAndSubmitThirdParty({
      merchantAccount: "TestMerchant",
      shopperEmail: "shopper@example.com",
      shopperReference: "shopper-1",
      recurring: { contract: "PAYOUT" },
      dateOfBirth: "1990-01-01",
      nationality: "NL",
      entityType: "NaturalPerson",
      reference: "ref-2",
      amount: { currency: "EUR", value: 500 },
    });
    await client.submitThirdParty({
      merchantAccount: "TestMerchant",
      reference: "ref-3",
      amount: { currency: "EUR", value: 500 },
      shopperEmail: "shopper@example.com",
      shopperReference: "shopper-1",
      recurring: { contract: "PAYOUT" },
      selectedRecurringDetailReference: "LATEST",
    });

    expect(calls.map((call) => call.url)).toEqual([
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
      return json({ pspReference: "PSP5", response: "payout-confirm-received" });
    });
    const client = new PayoutServiceClient({ fetch, maxRetries: 2 });

    const res = await client.confirmThirdParty(modifyRequest);

    expect(res.response).toBe("payout-confirm-received");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 before retrying", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("too many requests", {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ pspReference: "PSP6", response: "payout-decline-received" });
    });
    const client = new PayoutServiceClient({ fetch, maxRetries: 1 });

    const res = await client.declineThirdParty(modifyRequest);

    expect(res.response).toBe("payout-decline-received");
    expect(calls).toHaveLength(2);
  });

  test("throws PayoutApiError with the parsed body on a non-retryable 422", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errorCode: "702", message: "Required field missing", status: 422 }, 422)
    );
    const client = new PayoutServiceClient({ fetch });

    let caught: unknown;
    try {
      await client.payout({
        merchantAccount: "TestMerchant",
        reference: "ref-4",
        amount: { currency: "EUR", value: 1 },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PayoutApiError);
    const apiError = caught as PayoutApiError;
    expect(apiError.status).toBe(422);
    expect((apiError.body as JsonObject).errorCode).toBe("702");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new PayoutServiceClient({ fetch, maxRetries: 1 });

    await expect(client.confirmThirdParty(modifyRequest)).rejects.toBeInstanceOf(PayoutApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (_call: RecordedCall): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new PayoutServiceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.declineThirdParty(modifyRequest)).rejects.toThrow();
  });

  test("buildUrl resolves relative paths against the configured base", () => {
    const client = new PayoutServiceClient({ baseUrl: "https://example.test/v46" });
    expect(client.buildUrl("/payout")).toBe("https://example.test/v46/payout");
    expect(client.buildUrl("payout")).toBe("https://example.test/v46/payout");
  });

  test("parses a non-JSON error body as text", async () => {
    const { fetch } = mockFetch(() => new Response("gateway down", { status: 400 }));
    const client = new PayoutServiceClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.submitThirdParty({
        merchantAccount: "TestMerchant",
        reference: "ref-5",
        amount: { currency: "EUR", value: 1 },
        shopperEmail: "shopper@example.com",
        shopperReference: "shopper-1",
        recurring: { contract: "PAYOUT" },
        selectedRecurringDetailReference: "LATEST",
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PayoutApiError);
    expect((caught as PayoutApiError).body).toBe("gateway down");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 6 unique POST operations of the Payout API v46", () => {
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
    expect(confirm?.inputSchema.safeParse({ merchantAccount: "TestMerchant" }).success).toBe(false);
    expect(confirm?.inputSchema.safeParse(modifyRequest).success).toBe(true);
    expect(findTool("payout")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("payout")?.inputSchema.safeParse({
        merchantAccount: "TestMerchant",
        reference: "ref",
        amount: { currency: "EUR", value: 10 },
      }).success
    ).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ pspReference: "PSP7", response: "confirmed" }));
    const client = new PayoutServiceClient({ fetch });

    const res = await callTool("confirmThirdParty", modifyRequest, client);

    expect((res as JsonObject).pspReference).toBe("PSP7");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/confirmThirdParty`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PayoutServiceClient({ fetch });

    await expect(callTool("payout", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
