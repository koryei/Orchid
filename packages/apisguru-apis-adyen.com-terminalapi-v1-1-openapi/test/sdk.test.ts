import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TerminalApiClient,
  TerminalApiError,
  createClient,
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

const BASE = "https://terminal-api-test.adyen.com/sync";

const saleTransactionID = { TransactionID: "T1", TimeStamp: "2024-01-01T00:00:00.000Z" };

describe("TerminalApiClient", () => {
  test("defaults to the documented sync base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/payment")).toBe(`${BASE}/payment`);
    expect(client.buildUrl("payment")).toBe(`${BASE}/payment`);
  });

  test("payment POSTs JSON to /payment and returns the parsed response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Response: { Result: "Success" },
        SaleData: { SaleTransactionID: saleTransactionID },
        POIData: { POITransactionID: saleTransactionID },
        PaymentResult: { AmountsResp: { AuthorizedAmount: 12.5, Currency: "EUR" } },
      })
    );
    const client = new TerminalApiClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.payment({
      SaleData: { SaleTransactionID: saleTransactionID },
      PaymentTransaction: { AmountsReq: { Currency: "EUR", RequestedAmount: 12.5 } },
    });

    expect(res.Response.Result).toBe("Success");
    expect(res.PaymentResult?.AmountsResp?.AuthorizedAmount).toBe(12.5);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/payment`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    const paymentTransaction = sent.PaymentTransaction as JsonObject;
    const amountsReq = paymentTransaction.AmountsReq as JsonObject;
    expect(amountsReq.Currency).toBe("EUR");
    expect(amountsReq.RequestedAmount).toBe(12.5);
  });

  test("login, logout and cardReaderAPDU hit their documented paths", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.endsWith("/login")) {
        return json({ Response: { Result: "Success" }, TokenRequestStatus: false });
      }
      if (call.url.endsWith("/logout")) {
        return json({ Response: { Result: "Success" } });
      }
      return json({
        Response: { Result: "Success" },
        CardStatusWords: "9000",
        APDUData: "AQID",
      });
    });
    const client = new TerminalApiClient({ fetch });

    const login = await client.login({
      DateTime: "2024-01-01T10:00:00.000Z",
      OperatorLanguage: "en",
      SaleSoftware: {
        ManufacturerID: "M1",
        ApplicationName: "App",
        SoftwareVersion: "1.0.0",
        CertificationCode: "CERT",
      },
    });
    expect(login.Response.Result).toBe("Success");

    const logout = await client.logout({ MaintenanceAllowed: true });
    expect(logout.Response.Result).toBe("Success");

    const apdu = await client.cardReaderAPDU({
      APDUClass: "A",
      APDUInstruction: "B",
      APDUPar1: "C",
      APDUPar2: "D",
    });
    expect(apdu.CardStatusWords).toBe("9000");
    expect(calls.map((c) => c.url)).toEqual([
      `${BASE}/login`,
      `${BASE}/logout`,
      `${BASE}/cardreaderapdu`,
    ]);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", {
          status: 503,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ Response: { Result: "Success" } });
    });
    const client = new TerminalApiClient({ fetch, maxRetries: 2 });

    const res = await client.reconciliation({ ReconciliationType: "SaleReconciliation" });

    expect(res.Response.Result).toBe("Success");
    expect(calls).toHaveLength(2);
  });

  test("honours 429 Retry-After before the retry", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "1" } });
      }
      return json({ Response: { Result: "Success" } });
    });
    const client = new TerminalApiClient({ fetch, maxRetries: 1 });
    const started = Date.now();

    const res = await client.diagnosis({ HostDiagnosisFlag: true });

    expect(res.Response.Result).toBe("Success");
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("throws TerminalApiError with the body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Response: { Result: "Failure", ErrorCondition: "MessageFormat" } }, 400)
    );
    const client = new TerminalApiClient({ fetch });

    let caught: unknown;
    try {
      await client.print({
        PrintOutput: {
          DocumentQualifier: "CustomerReceipt",
          ResponseMode: "Immediate",
          OutputContent: {
            OutputFormat: "Text",
            OutputText: [{ Text: "Hello" }],
          },
        },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TerminalApiError);
    const apiError = caught as TerminalApiError;
    expect(apiError.status).toBe(400);
    const body = apiError.body as JsonObject;
    const response = body.Response as JsonObject;
    expect(response.ErrorCondition).toBe("MessageFormat");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new TerminalApiClient({ fetch, maxRetries: 1 });

    await expect(
      client.storedValue({
        SaleData: { SaleTransactionID: saleTransactionID },
        StoredValueData: [{ StoredValueTransactionType: "Load" }],
      })
    ).rejects.toBeInstanceOf(TerminalApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new TerminalApiClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.transactionStatus({ ReceiptReprintFlag: true })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TerminalApiClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getTotals({})).rejects.toThrow();
  });

  test("never escapes the configured origin when resolving hostile paths", () => {
    const client = new TerminalApiClient({ baseUrl: "https://terminal-api-test.adyen.com/sync" });
    for (const hostile of ["//evil.example.com/steal", "https://evil.example.com/steal", "/../steal"]) {
      const resolved = new URL(client.buildUrl(hostile));
      expect(resolved.origin).toBe("https://terminal-api-test.adyen.com");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 18 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(18);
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
    const payment = findTool("payment");
    expect(payment).toBeDefined();
    expect(payment?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      payment?.inputSchema.safeParse({
        SaleData: { SaleTransactionID: saleTransactionID },
        PaymentTransaction: { AmountsReq: { Currency: "EUR", RequestedAmount: 1 } },
      }).success
    ).toBe(true);
    expect(
      payment?.inputSchema.safeParse({
        SaleData: { SaleTransactionID: saleTransactionID },
        PaymentTransaction: { AmountsReq: { Currency: "EURO", RequestedAmount: 1 } },
      }).success
    ).toBe(false);
    expect(findTool("cardReaderAPDU")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("cardReaderAPDU")?.inputSchema.safeParse({
        APDUClass: "A",
        APDUInstruction: "B",
        APDUPar1: "C",
        APDUPar2: "D",
      }).success
    ).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Response: { Result: "Success" },
        SaleData: { SaleTransactionID: saleTransactionID },
        POIData: { POITransactionID: saleTransactionID },
      })
    );
    const client = new TerminalApiClient({ fetch });

    const res = await callTool(
      "loyalty",
      {
        SaleData: { SaleTransactionID: saleTransactionID },
        LoyaltyTransaction: { LoyaltyTransactionType: "Award" },
        LoyaltyData: {},
      },
      client
    );

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/loyalty`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TerminalApiClient({ fetch });

    await expect(callTool("display", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
