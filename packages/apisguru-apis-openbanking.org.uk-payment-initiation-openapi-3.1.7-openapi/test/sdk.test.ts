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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(41);
    expect(new Set(keys).size).toBe(41);
    expect(keys).toContain("POST /domestic-payment-consents");
    expect(keys).toContain("GET /domestic-payment-consents/{ConsentId}/funds-confirmation");
    expect(keys).toContain("POST /file-payment-consents/{ConsentId}/file");
    expect(keys).toContain(
      "GET /international-standing-orders/{InternationalStandingOrderPaymentId}/payment-details"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDomesticPaymentConsent encodes the path parameter and sends FAPI headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ Data: { ConsentId: "PDC_1", Status: "AwaitingAuthorisation" } }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.getDomesticPaymentConsent("PDC_1", { xFapiInteractionId: "interaction-1" });
    expect(result).toEqual({ Data: { ConsentId: "PDC_1", Status: "AwaitingAuthorisation" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://openbanking.org.uk/open-banking/v3.1/pisp/domestic-payment-consents/PDC_1"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("x-fapi-interaction-id")).toBe("interaction-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createDomesticPaymentConsent posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Data: { ConsentId: "PDC_2" } }, 201));
    const client = createClient({ fetch });
    const payload = { Data: { Initiation: { InstructionIdentification: "instr-1" } }, Risk: {} };
    const result = await client.createDomesticPaymentConsent(payload, { xIdempotencyKey: "idem-1" });
    expect(result).toEqual({ Data: { ConsentId: "PDC_2" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-idempotency-key")).toBe("idem-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("uploadFilePaymentConsentFile targets the nested file path", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new OrchidClient({ fetch, baseUrl: "https://bank.example/open-banking/v3.1/pisp" });
    await client.uploadFilePaymentConsentFile("PDC_3", { file: "base64-payload" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://bank.example");
    expect(url.pathname).toBe("/open-banking/v3.1/pisp/file-payment-consents/PDC_3/file");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Code: "429" }, 429, { "Retry-After": "0" }) : json({ Data: { FundsAvailable: true } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDomesticPaymentConsentFundsConfirmation("PDC_1")).resolves.toEqual({
      Data: { FundsAvailable: true },
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "503", Message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDomesticPayment("DP_1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Code: "503", Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "401" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getInternationalPayment("IP_1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getFilePaymentConsent("PDC_1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDomesticStandingOrder("DSO_1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects missing path parameters and non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", accessToken: "t" });
    expect(() => client.buildUrl("/domestic-payments/{DomesticPaymentId}", {})).toThrow(
      "Missing path parameter: DomesticPaymentId"
    );
    expect(() => client.buildUrl("/domestic-payments")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("/domestic-payments")).not.toThrow();
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://bank.example/open-banking/v3.1/pisp" });
    expect(() =>
      client.buildUrl("/domestic-payments/{DomesticPaymentId}", { DomesticPaymentId: "../../admin" })
    ).toThrow("Invalid path parameter: DomesticPaymentId");
    expect(() =>
      client.buildUrl("/domestic-payments/{DomesticPaymentId}", { DomesticPaymentId: "a/b" })
    ).toThrow("Invalid path parameter: DomesticPaymentId");
    expect(
      client.buildUrl("/domestic-payments/{DomesticPaymentId}", { DomesticPaymentId: "DP_1" }).pathname
    ).toBe("/open-banking/v3.1/pisp/domestic-payments/DP_1");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getDomesticPayment("DP_1", { xFapiInteractionId: "abc\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_domestic_payment handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Data: { DomesticPaymentId: "DP_1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_domestic_payment");
    if (!tool) {
      throw new Error("get_domestic_payment tool missing");
    }
    const result = await tool.handler({ DomesticPaymentId: "DP_1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Data\":{\"DomesticPaymentId\":\"DP_1\"}}");
    expect(calls[0]?.url.endsWith("/domestic-payments/DP_1")).toBe(true);
  });

  test("create_domestic_payment validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Data: { DomesticPaymentId: "DP_2" } }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_domestic_payment", { ConsentId: "x" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_domestic_payment", { body: { Data: { ConsentId: "PDC_1" } } });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Data: { ConsentId: "PDC_1" } });
  });

  test("HTTP failures are reported as tool errors with the status code", async () => {
    const { fetch } = mockFetch(() => json({ Code: "401", Message: "unauthorised" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_file_payment", { FilePaymentId: "FP_1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(41);
    expect(server.version).toBe("3.1.7");
  });
});
