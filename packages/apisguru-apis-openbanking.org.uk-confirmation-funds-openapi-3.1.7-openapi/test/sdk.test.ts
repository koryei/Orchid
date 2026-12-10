import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  resolvePath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const consentResponse = {
  Data: {
    ConsentId: "consent-1",
    CreationDateTime: "2024-01-01T00:00:00+00:00",
    Status: "Authorised",
    StatusUpdateDateTime: "2024-01-01T00:00:00+00:00",
    DebtorAccount: {
      SchemeName: "UK.OBIE.SortCodeAccountNumber",
      Identification: "08080021325698",
      Name: "Debtor",
    },
    ExpirationDateTime: "2024-02-01T00:00:00+00:00",
  },
  Links: { Self: "https://openbanking.org.uk/funds-confirmation-consents/consent-1" },
  Meta: { TotalPages: 1 },
};

const confirmationResponse = {
  Data: {
    FundsConfirmationId: "funds-1",
    ConsentId: "consent-1",
    CreationDateTime: "2024-01-01T00:00:00+00:00",
    FundsAvailable: true,
    Reference: "ref-1",
    InstructedAmount: { Amount: "10.00", Currency: "GBP" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /funds-confirmation-consents",
      "DELETE /funds-confirmation-consents/{ConsentId}",
      "GET /funds-confirmation-consents/{ConsentId}",
      "POST /funds-confirmations",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("resolvePath encodes parameters and rejects traversal", () => {
    expect(resolvePath("/funds-confirmation-consents/{ConsentId}", { ConsentId: "a/b c" })).toBe(
      "/funds-confirmation-consents/a%2Fb%20c"
    );
    expect(() => resolvePath("/funds-confirmation-consents/{ConsentId}", {})).toThrow("Missing path parameter");
    expect(() => resolvePath("/funds-confirmation-consents/{ConsentId}", { ConsentId: "../admin" })).toThrow(
      "Path traversal rejected"
    );
    expect(resolvePath("/x/{A}/{B}", { A: "1", B: "2" })).toBe("/x/1/2");
  });
});

describe("OrchidClient", () => {
  test("createFundsConfirmationConsent posts JSON with FAPI headers", async () => {
    const { fetch, calls } = mockFetch(() => json(consentResponse, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createFundsConfirmationConsent(
      {
        Data: {
          DebtorAccount: { SchemeName: "UK.OBIE.SortCodeAccountNumber", Identification: "08080021325698" },
        },
      },
      { authorization: "Bearer token", xFapiInteractionId: "interaction-1" }
    );
    expect(result.Data.ConsentId).toBe("consent-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://openbanking.org.uk/funds-confirmation-consents");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("x-fapi-interaction-id")).toBe("interaction-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Data: {
        DebtorAccount: { SchemeName: "UK.OBIE.SortCodeAccountNumber", Identification: "08080021325698" },
      },
    });
  });

  test("getFundsConfirmationConsent interpolates the ConsentId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(consentResponse));
    const client = createClient({ fetch });
    const result = await client.getFundsConfirmationConsent("consent 1");
    expect(result.Data.Status).toBe("Authorised");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://openbanking.org.uk/funds-confirmation-consents/consent%201");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("deleteFundsConfirmationConsent tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteFundsConfirmationConsent("consent-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("createFundsConfirmation posts the confirmation payload", async () => {
    const { fetch, calls } = mockFetch(() => json(confirmationResponse, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/open-banking/v3.1/cbpii" });
    const result = await client.createFundsConfirmation({
      Data: { ConsentId: "consent-1", Reference: "ref-1", InstructedAmount: { Amount: "10.00", Currency: "GBP" } },
    });
    expect(result.Data.FundsAvailable).toBe(true);
    expect(calls[0]?.url).toBe("https://example.test/open-banking/v3.1/cbpii/funds-confirmations");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Data: { ConsentId: "consent-1", Reference: "ref-1", InstructedAmount: { Amount: "10.00", Currency: "GBP" } },
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Code: "429" }, 429, { "Retry-After": "0" }) : json(consentResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFundsConfirmationConsent("consent-1")).resolves.toEqual(consentResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "503", Message: "down", Errors: [] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFundsConfirmationConsent("consent-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Code: "503", Message: "down", Errors: [] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "401" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getFundsConfirmationConsent("consent-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getFundsConfirmationConsent("consent-1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(consentResponse));
    const client = new OrchidClient({ fetch, headers: { "x-fapi-interaction-id": "a\r\nInjected: 1" } });
    await expect(client.getFundsConfirmationConsent("consent-1")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/funds-confirmations")).toThrow("Unsupported protocol");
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
      client.getFundsConfirmationConsent("consent-1", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /funds-confirmation-consents",
      "GET /funds-confirmation-consents/{ConsentId}",
      "DELETE /funds-confirmation-consents/{ConsentId}",
      "POST /funds-confirmations",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get consent handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(consentResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_funds_confirmation_consents_consent_id");
    if (!tool) {
      throw new Error("get consent tool missing");
    }
    const result = await tool.handler({ ConsentId: "consent-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(consentResponse));
    expect(calls[0]?.url).toBe("https://openbanking.org.uk/funds-confirmation-consents/consent-1");
  });

  test("create consent handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Code: "401", Message: "bad token", Errors: [] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_funds_confirmation_consents", { body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_funds_confirmation_consents", {
      body: {
        Data: { DebtorAccount: { SchemeName: "UK.OBIE.IBAN", Identification: "GB33BUKB20201555555555" } },
      },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete consent handler returns a no-content result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_funds_confirmation_consents_consent_id", {
      ConsentId: "consent-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("create confirmation handler rejects malformed amounts", async () => {
    const { fetch, calls } = mockFetch(() => json(confirmationResponse, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_funds_confirmations", {
      body: { Data: { ConsentId: "c", Reference: "r", InstructedAmount: { Amount: "ten", Currency: "GBP" } } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("create_funds_confirmations", {
      body: { Data: { ConsentId: "c", Reference: "r", InstructedAmount: { Amount: "10.00", Currency: "GBP" } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.name).toBe("apisguru-apis-openbanking.org.uk-confirmation-funds-openapi-3.1.7-openapi");
  });
});
