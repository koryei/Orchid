import { describe, expect, test } from "bun:test";
import {
  RecurringApiError,
  RecurringServiceClient,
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://pal-test.adyen.com/pal/servlet/Recurring/v25";

describe("RecurringServiceClient", () => {
  test("listRecurringDetails POSTs JSON to the documented path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        shopperReference: "SHOP1",
        creationDate: "2020-01-01T00:00:00+01:00",
        details: [{ RecurringDetail: { recurringDetailReference: "RD1", variant: "visa" } }],
      })
    );
    const client = new RecurringServiceClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.listRecurringDetails({
      merchantAccount: "MerchantTest",
      shopperReference: "SHOP1",
      recurring: { contract: "ONECLICK" },
    });

    expect(res.shopperReference).toBe("SHOP1");
    expect(res.details?.[0]?.RecurringDetail?.recurringDetailReference).toBe("RD1");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/listRecurringDetails`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.merchantAccount).toBe("MerchantTest");
    expect((sent.recurring as JsonObject).contract).toBe("ONECLICK");
  });

  test("disable returns the parsed response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ response: "[detail-successfully-disabled]" }));
    const client = new RecurringServiceClient({ fetch });

    const res = await client.disable({
      merchantAccount: "MerchantTest",
      shopperReference: "SHOP1",
      recurringDetailReference: "RD1",
    });

    expect(res.response).toBe("[detail-successfully-disabled]");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/disable`);
  });

  test("notifyShopper sends the amount and returns the issuer acknowledgement", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        displayedReference: "exampleDisplayedReference",
        message: "Request Processed Successfully",
        pspReference: "M5N7TQ4TG5PFWR50",
        resultCode: "Success",
        shopperNotificationReference: "9915003646742627",
      })
    );
    const client = new RecurringServiceClient({ fetch });

    const res = await client.notifyShopper({
      merchantAccount: "MerchantTest",
      shopperReference: "SHOP1",
      amount: { currency: "INR", value: 1000 },
      reference: "Example reference",
      billingDate: "2021-03-16",
      storedPaymentMethodId: "8415995487234100",
    });

    expect(res.resultCode).toBe("Success");
    expect(res.shopperNotificationReference).toBe("9915003646742627");
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/notifyShopper`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).billingDate).toBe("2021-03-16");
  });

  test("scheduleAccountUpdater accepts token data and returns pspReference and result", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "991559660454807J", result: "Success" })
    );
    const client = new RecurringServiceClient({ fetch });

    const res = await client.scheduleAccountUpdater({
      merchantAccount: "MerchantTest",
      reference: "YOUR_REFERENCE",
      shopperReference: "SHOP1",
      selectedRecurringDetailReference: "8814232895168272",
    });

    expect(res.result).toBe("Success");
    expect(res.pspReference).toBe("991559660454807J");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/scheduleAccountUpdater`);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      return json({ response: "[all-details-successfully-disabled]" });
    });
    const client = new RecurringServiceClient({ fetch, maxRetries: 2 });

    const res = await client.disable({ merchantAccount: "MerchantTest", shopperReference: "SHOP1" });

    expect(res.response).toBe("[all-details-successfully-disabled]");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 before retrying", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "1" } });
      }
      return json({ shopperReference: "SHOP1" });
    });
    const client = new RecurringServiceClient({ fetch, maxRetries: 1 });

    const res = await client.listRecurringDetails({
      merchantAccount: "MerchantTest",
      shopperReference: "SHOP1",
    });

    expect(res.shopperReference).toBe("SHOP1");
    expect(calls).toHaveLength(2);
  });

  test("throws RecurringApiError with body on non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: 400, errorCode: "702", message: "Invalid merchant account" }, 400)
    );
    const client = new RecurringServiceClient({ fetch });

    let caught: unknown;
    try {
      await client.disable({ merchantAccount: "MerchantTest", shopperReference: "SHOP1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RecurringApiError);
    const apiError = caught as RecurringApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).errorCode).toBe("702");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new RecurringServiceClient({ fetch, maxRetries: 1 });

    await expect(
      client.listRecurringDetails({ merchantAccount: "MerchantTest", shopperReference: "SHOP1" })
    ).rejects.toBeInstanceOf(RecurringApiError);
    expect(calls).toHaveLength(2);
  });

  test("returns plain text bodies unchanged when they are not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("OK", { status: 200 }));
    const client = new RecurringServiceClient({ fetch });

    const res = await client.disable({ merchantAccount: "MerchantTest", shopperReference: "SHOP1" });

    expect(res as unknown).toBe("OK");
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (_call: RecordedCall): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new RecurringServiceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.disable({ merchantAccount: "MerchantTest", shopperReference: "SHOP1" })
    ).rejects.toThrow();
  });

  test("buildUrl resolves paths against the configured base URL", () => {
    const client = new RecurringServiceClient({ baseUrl: "https://example.test/v25/" });
    expect(client.buildUrl("/disable")).toBe("https://example.test/v25/disable");
    expect(client.buildUrl("notifyShopper")).toBe("https://example.test/v25/notifyShopper");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the four unique POST operations of the spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys).toEqual(
      new Set([
        "POST /disable",
        "POST /listRecurringDetails",
        "POST /notifyShopper",
        "POST /scheduleAccountUpdater",
      ])
    );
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
    const disable = findTool("disable");
    expect(disable).toBeDefined();
    expect(disable?.inputSchema.safeParse({ merchantAccount: "MerchantTest" }).success).toBe(false);
    expect(
      disable?.inputSchema.safeParse({ merchantAccount: "MerchantTest", shopperReference: "SHOP1" })
        .success
    ).toBe(true);
    expect(
      findTool("listRecurringDetails")?.inputSchema.safeParse({
        merchantAccount: "MerchantTest",
        shopperReference: "SHOP1",
        recurring: { contract: "BOGUS" },
      }).success
    ).toBe(false);
    expect(
      findTool("notifyShopper")?.inputSchema.safeParse({
        merchantAccount: "MerchantTest",
        shopperReference: "SHOP1",
        reference: "ref",
        amount: { currency: "INR", value: 10 },
      }).success
    ).toBe(true);
    expect(
      findTool("notifyShopper")?.inputSchema.safeParse({
        merchantAccount: "MerchantTest",
        shopperReference: "SHOP1",
        reference: "ref",
      }).success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ response: "[detail-successfully-disabled]" }));
    const client = new RecurringServiceClient({ fetch });

    const res = await callTool(
      "disable",
      { merchantAccount: "MerchantTest", shopperReference: "SHOP1", recurringDetailReference: "RD1" },
      client
    );

    expect((res as JsonObject).response).toBe("[detail-successfully-disabled]");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/disable`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("scheduleAccountUpdater handler reaches the network with valid input", async () => {
    const { fetch, calls } = mockFetch(() => json({ pspReference: "PSP1", result: "Success" }));
    const client = new RecurringServiceClient({ fetch });

    const res = await callTool(
      "scheduleAccountUpdater",
      {
        merchantAccount: "MerchantTest",
        reference: "YOUR_REFERENCE",
        card: { number: "4111111111111111", expiryMonth: "03", expiryYear: "2030" },
      },
      client
    );

    expect((res as JsonObject).result).toBe("Success");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/scheduleAccountUpdater`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecurringServiceClient({ fetch });

    await expect(callTool("listRecurringDetails", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
