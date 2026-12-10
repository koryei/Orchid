import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SPEC_OPERATIONS: readonly string[] = [
  "GET /api/v2/accounts/premium/{id}/transactions/",
  "GET /api/v2/accounts/{id}/",
  "GET /api/v2/accounts/{id}/balances/",
  "GET /api/v2/accounts/{id}/details/",
  "GET /api/v2/accounts/{id}/transactions/",
  "GET /api/v2/agreements/enduser/",
  "POST /api/v2/agreements/enduser/",
  "DELETE /api/v2/agreements/enduser/{id}/",
  "GET /api/v2/agreements/enduser/{id}/",
  "PUT /api/v2/agreements/enduser/{id}/accept/",
  "GET /api/v2/institutions/",
  "GET /api/v2/institutions/{id}/",
  "GET /api/v2/payments/",
  "POST /api/v2/payments/",
  "GET /api/v2/payments/account/",
  "GET /api/v2/payments/creditors/",
  "POST /api/v2/payments/creditors/",
  "DELETE /api/v2/payments/creditors/{id}/",
  "GET /api/v2/payments/creditors/{id}/",
  "GET /api/v2/payments/fields/{institution_id}/",
  "DELETE /api/v2/payments/{id}/",
  "GET /api/v2/payments/{id}/",
  "POST /api/v2/payments/{id}/submit/",
  "GET /api/v2/requisitions/",
  "POST /api/v2/requisitions/",
  "DELETE /api/v2/requisitions/{id}/",
  "GET /api/v2/requisitions/{id}/",
  "POST /api/v2/token/new/",
  "POST /api/v2/token/refresh/",
];

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(actual).toEqual([...SPEC_OPERATIONS]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAccount hits the templated path with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "acc-1", status: "READY", iban: "GB00" }));
    const client = new OrchidClient({ fetch, token: "jwt-token" });
    const account = await client.getAccount("acc-1");
    expect(account).toEqual({ id: "acc-1", status: "READY", iban: "GB00" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://ob.nordigen.com/api/v2/accounts/acc-1/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listInstitutions forwards query parameters", async () => {
    const institutions = [{ id: "N26_NTSBDEB1", name: "N26 Bank", countries: ["DE"] }];
    const { fetch, calls } = mockFetch(() => json(institutions));
    const client = createClient({ fetch });
    const result = await client.listInstitutions({ country: "DE", payments_enabled: "false" });
    expect(result).toEqual(institutions);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/institutions/");
    expect(url.searchParams.get("country")).toBe("DE");
    expect(url.searchParams.get("payments_enabled")).toBe("false");
  });

  test("createEndUserAgreement posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "eua-1", institution_id: "N26" }, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test" });
    const created = await client.createEndUserAgreement({ institution_id: "N26" });
    expect(created.id).toBe("eua-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2/agreements/enduser/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ institution_id: "N26" });
  });

  test("deleteRequisition resolves undefined on an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteRequisition("req-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://ob.nordigen.com/api/v2/requisitions/req-1/");
  });

  test("submitPayment sends the body to the submit endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ payment_id: "pay-1", payment_status: "PDNG" }));
    const client = new OrchidClient({ fetch });
    const payment = await client.submitPayment("pay-1", { redirect: "https://app.test/cb" });
    expect(payment.payment_id).toBe("pay-1");
    expect(calls[0]?.url).toBe("https://ob.nordigen.com/api/v2/payments/pay-1/submit/");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ redirect: "https://app.test/cb" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ access: "a" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.obtainToken({ secret_id: "s", secret_key: "k" })).resolves.toEqual({
      access: "a",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.refreshToken({ refresh: "r" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "invalid token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPayments()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRequisitions()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal values in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getAccount("../token")).rejects.toThrow("Invalid path parameter");
    await expect(client.getAccount("a/b")).rejects.toThrow("Invalid path parameter");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v2/institutions/")).toThrow("Unsupported protocol");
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
      client.listRequisitions({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([...SPEC_OPERATIONS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "acc-9", status: "READY" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_account");
    if (!tool) {
      throw new Error("get_account tool missing");
    }
    const result = await tool.handler({ id: "acc-9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "acc-9", status: "READY" }));
    expect(calls[0]?.url).toBe("https://ob.nordigen.com/api/v2/accounts/acc-9/");
  });

  test("list_institutions handler forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "ABN" }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_institutions", { query: { country: "NL" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([{ id: "ABN" }]));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("country")).toBe("NL");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "invalid" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_account", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_account", { id: "acc-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
