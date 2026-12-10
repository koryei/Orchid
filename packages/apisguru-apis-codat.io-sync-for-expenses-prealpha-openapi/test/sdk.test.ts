import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

const COMPANY_ID = "8a210b68-6988-11ed-a1eb-0242ac120002";
const SYNC_ID = "6fb40d5e-b13e-11ed-afa1-0242ac120002";
const TRANSACTION_ID = "336694d8-2dca-4cb5-a28d-3ccb83e55eee";

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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
    expect(keys).toEqual([
      "GET /companies/{companyId}/sync/expenses/config",
      "POST /companies/{companyId}/sync/expenses/config",
      "POST /companies/{companyId}/sync/expenses/connections/partnerExpense",
      "POST /companies/{companyId}/sync/expenses/data/expense-transactions",
      "GET /companies/{companyId}/sync/expenses/mappingOptions",
      "POST /companies/{companyId}/sync/expenses/syncs",
      "GET /companies/{companyId}/sync/expenses/syncs/lastSuccessful/status",
      "GET /companies/{companyId}/sync/expenses/syncs/latest/status",
      "GET /companies/{companyId}/sync/expenses/syncs/list/status",
      "GET /companies/{companyId}/sync/expenses/syncs/{syncId}/status",
      "GET /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions",
      "GET /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}",
      "POST /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}/attachments",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLatestSync interpolates the companyId path parameter", async () => {
    const status = { companyId: COMPANY_ID, syncStatus: "Completed", syncStatusCode: 2000 };
    const { fetch, calls } = mockFetch(() => json(status));
    const client = new OrchidClient({ fetch });
    await expect(client.getLatestSync(COMPANY_ID)).resolves.toEqual(status);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://api.codat.io/companies/${COMPANY_ID}/sync/expenses/syncs/latest/status`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listSyncTransactions forwards required page and optional pageSize", async () => {
    const payload = {
      results: [{ transactionId: TRANSACTION_ID, status: "Completed" }],
      pageNumber: 2,
      pageSize: 50,
      totalResults: 1,
      _links: { self: { href: "/self" }, current: { href: "/current" } },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listSyncTransactions(COMPANY_ID, SYNC_ID, { page: 2, pageSize: 50 });
    expect(result.results?.[0]?.transactionId).toBe(TRANSACTION_ID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/companies/${COMPANY_ID}/sync/expenses/syncs/${SYNC_ID}/transactions`);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("50");
  });

  test("createExpenseDataset posts a JSON body and decodes the dataset id", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasetId: "cd937d46-8e41-43a9-9477-a79158ffd98a" }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const response = await client.createExpenseDataset(COMPANY_ID, {
      items: [
        {
          id: "4d7c6929-7770-412b-91bb-44d3bc71d111",
          type: "Payment",
          issueDate: "2021-05-21T00:00:00+00:00",
          currency: "GBP",
          lines: [{ accountRef: { id: "9aa5b894" }, netAmount: 110.42, taxAmount: 14.43 }],
        },
      ],
    });
    expect(response.datasetId).toBe("cd937d46-8e41-43a9-9477-a79158ffd98a");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("secret-key")}`);
    const sent = JSON.parse(String(calls[0]?.body)) as { items: { type: string }[] };
    expect(sent.items[0]?.type).toBe("Payment");
  });

  test("uploadAttachment sends multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1400000000122699154" }));
    const client = new OrchidClient({ fetch });
    const attachment = await client.uploadAttachment(
      COMPANY_ID,
      SYNC_ID,
      TRANSACTION_ID,
      new Blob(["receipt-bytes"], { type: "text/plain" })
    );
    expect(attachment.id).toBe("1400000000122699154");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith(
      `/syncs/${SYNC_ID}/transactions/${TRANSACTION_ID}/attachments`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ syncId: SYNC_ID })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.initiateSync(COMPANY_ID, { datasetIds: [SYNC_ID] })).resolves.toEqual({
      syncId: SYNC_ID,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMappingOptions(COMPANY_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCompanyConfiguration(COMPANY_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSyncs(COMPANY_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLastSuccessfulSync(COMPANY_ID, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/companies/{companyId}/sync/expenses/config")).toThrow(
      "Missing path parameter: companyId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.getLatestSync(COMPANY_ID)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_latest_sync handler executes the SDK call and returns JSON text", async () => {
    const status = { companyId: COMPANY_ID, syncStatus: "Completed" };
    const { fetch } = mockFetch(() => json(status));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_latest_sync");
    if (!tool) {
      throw new Error("get_latest_sync tool missing");
    }
    const result = await tool.handler({ companyId: COMPANY_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(status));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_latest_sync", { companyId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_latest_sync", { companyId: COMPANY_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_sync_transactions requires page and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ results: [], pageNumber: 1, pageSize: 100, totalResults: 0, _links: {} })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingPage = await server.callTool("list_sync_transactions", {
      companyId: COMPANY_ID,
      syncId: SYNC_ID,
    });
    expect(missingPage.isError).toBe(true);
    const ok = await server.callTool("list_sync_transactions", {
      companyId: COMPANY_ID,
      syncId: SYNC_ID,
      page: 1,
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("1");
  });

  test("upload_attachment builds a named file part", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "attachment-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("upload_attachment", {
      companyId: COMPANY_ID,
      syncId: SYNC_ID,
      transactionId: TRANSACTION_ID,
      content: "receipt-bytes",
      fileName: "receipt.txt",
      mediaType: "text/plain",
    });
    expect(result.isError).toBeUndefined();
    const form = calls[0]?.body;
    expect(form instanceof FormData).toBe(true);
    if (form instanceof FormData) {
      const part = form.get("file");
      expect(part instanceof File).toBe(true);
      if (part instanceof File) {
        expect(part.name).toBe("receipt.txt");
      }
    }
  });

  test("unknown tools return an error result and listTools covers every operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
