import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BankAccount,
  type DocumentInsert,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toBase64 } from "../src/mcp";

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

function sorted(keys: readonly string[]): string[] {
  return [...keys].sort();
}

const BANK_ACCOUNT: BankAccount = { id: 1, name: "Main", account_number: "123", currency: "HUF" };

const EXPECTED_ENDPOINTS = [
  "GET /bank-accounts",
  "POST /bank-accounts",
  "DELETE /bank-accounts/{id}",
  "GET /bank-accounts/{id}",
  "PUT /bank-accounts/{id}",
  "GET /currencies",
  "GET /document-blocks",
  "GET /documents",
  "POST /documents",
  "GET /documents/{id}",
  "POST /documents/{id}/cancel",
  "POST /documents/{id}/create-from-proforma",
  "GET /documents/{id}/download",
  "GET /documents/{id}/online-szamla",
  "DELETE /documents/{id}/payments",
  "GET /documents/{id}/payments",
  "PUT /documents/{id}/payments",
  "GET /documents/{id}/public-url",
  "POST /documents/{id}/send",
  "GET /organization",
  "GET /partners",
  "POST /partners",
  "DELETE /partners/{id}",
  "GET /partners/{id}",
  "PUT /partners/{id}",
  "GET /products",
  "POST /products",
  "DELETE /products/{id}",
  "GET /products/{id}",
  "PUT /products/{id}",
  "GET /utils/convert-legacy-id/{id}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sorted(keys)).toEqual(sorted(EXPECTED_ENDPOINTS));
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sends the API key header and lists bank accounts", async () => {
    const payload = { current_page: 1, per_page: 25, total: 1, data: [BANK_ACCOUNT] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listBankAccount({ page: 2, per_page: 10 });
    expect(result.total).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-API-KEY")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.billingo.hu");
    expect(url.pathname).toBe("/v3/bank-accounts");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("10");
  });

  test("serialises JSON bodies and substitutes path parameters", async () => {
    const address = { country_code: "HU", post_code: "1051", city: "Budapest", address: "Fo utca 1" };
    const { fetch, calls } = mockFetch(() => json({ id: 7, name: "Acme", address }, 201));
    const client = createClient({ fetch });
    const partner = await client.createPartner({ name: "Acme", address });
    expect(partner.id).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Acme", address });

    const { fetch: detailFetch, calls: detailCalls } = mockFetch(() => json({ id: 42 }));
    const detailClient = new OrchidClient({ fetch: detailFetch });
    await detailClient.getId(42);
    expect(new URL(detailCalls[0]?.url ?? "").pathname).toBe("/v3/utils/convert-legacy-id/42");
  });

  test("creates a document with a typed body", async () => {
    const body: DocumentInsert = {
      partner_id: 1,
      block_id: 2,
      type: "invoice",
      fulfillment_date: "2024-01-10",
      due_date: "2024-01-24",
      payment_method: "wire_transfer",
      language: "hu",
      currency: "HUF",
      items: [{ product_id: 3, quantity: 2 }],
    };
    const { fetch, calls } = mockFetch(() => json({ id: 99, invoice_number: "PREFIX / 2024-000001" }, 201));
    const client = new OrchidClient({ fetch });
    const document = await client.createDocument(body);
    expect(document.id).toBe(99);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/documents");
  });

  test("downloads a document PDF as raw bytes", async () => {
    const pdf = new Uint8Array([37, 80, 68, 70, 45]);
    const { fetch, calls } = mockFetch(
      () => new Response(pdf, { status: 200, headers: { "Content-Type": "application/pdf" } })
    );
    const client = new OrchidClient({ fetch });
    const bytes = await client.downloadDocument(12);
    expect(Array.from(bytes)).toEqual([37, 80, 68, 70, 45]);
    expect(calls[0]?.headers.get("Accept")).toContain("application/pdf");
  });

  test("surfaces a 202 pending PDF as an ApiError", async () => {
    const { fetch } = mockFetch(() => json({ message: "not ready" }, 202));
    const client = new OrchidClient({ fetch });
    const error = await client.downloadDocument(12).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(202);
    }
  });

  test("updates payment history with an array body", async () => {
    const payments = [{ date: "2024-02-01", price: 1000, payment_method: "cash" }];
    const { fetch, calls } = mockFetch(() => json(payments));
    const client = new OrchidClient({ fetch });
    const result = await client.updatePayment(4, payments);
    expect(result).toEqual(payments);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/documents/4/payments");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual(payments);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(BANK_ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBankAccount(1)).resolves.toEqual(BANK_ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOrganizationData().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPartner()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listProduct()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDocument(1, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and builds same-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/partners")).toThrow("Unsupported protocol");
    const sane = new OrchidClient({ baseUrl: "https://api.billingo.hu/v3" });
    expect(sane.buildUrl("/partners", { page: 1 }).toString()).toBe("https://api.billingo.hu/v3/partners?page=1");
    expect(sane.buildUrl("/partners", { page: undefined, per_page: null }).toString()).toBe(
      "https://api.billingo.hu/v3/partners"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(sorted(keys)).toEqual(sorted(EXPECTED_ENDPOINTS));
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("get_partner handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 5, name: "Bolt" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_partner");
    if (!tool) {
      throw new Error("get_partner tool missing");
    }
    const result = await tool.handler({ id: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":5,"name":"Bolt"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/partners/5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_product", { id: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_product", { id: 3 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tools acknowledge empty 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_product", { id: 8 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("download_document returns base64 PDF text", async () => {
    const { fetch } = mockFetch(() => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("download_document", { id: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"contentType":"application/pdf","byteLength":3,"base64":"AQID"}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });

  test("toBase64 pads partial triples", () => {
    expect(toBase64(new Uint8Array([]))).toBe("");
    expect(toBase64(new Uint8Array([65]))).toBe("QQ==");
    expect(toBase64(new Uint8Array([65, 66]))).toBe("QUI=");
    expect(toBase64(new Uint8Array([65, 66, 67]))).toBe("QUJD");
  });
});
