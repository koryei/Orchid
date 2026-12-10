import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BillingClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Invoice,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const INVOICE_NAME = "2017-02-05-123456789";
const INVOICE_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Billing/invoices`;
const INVOICE: Invoice = {
  id: `${INVOICE_PATH}/${INVOICE_NAME}`,
  name: INVOICE_NAME,
  properties: {
    downloadUrl: { expiryTime: "2017-02-13T20:46:30Z", url: "https://microsoft.com" },
    invoicePeriodEndDate: "2017-02-01",
    invoicePeriodStartDate: "2017-01-01",
  },
  type: "Microsoft.Billing/invoices",
};
const INVOICE_LIST = { value: [INVOICE] };
const OPERATIONS = {
  value: [
    {
      display: { operation: "read", provider: "Microsoft.Billing", resource: "invoices" },
      name: "Microsoft.Billing/invoices/read",
    },
  ],
};

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(4);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(4);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Operations_List",
      "Invoices_List",
      "Invoices_GetLatest",
      "Invoices_Get",
    ]);
  });
});

describe("BillingClient", () => {
  test("listOperations requests the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new BillingClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.Billing/invoices/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Billing/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-02-27-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listInvoices forwards expand, filter, skiptoken and top query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(INVOICE_LIST));
    const client = new BillingClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listInvoices({
      expand: "downloadUrl",
      filter: "invoicePeriodStartDate le 2017-02-01",
      skiptoken: "page-2",
      top: 5,
    });
    expect(result.value?.[0]?.name).toBe(INVOICE_NAME);
    expect(calls[0]?.url.pathname).toBe(INVOICE_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("downloadUrl");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("invoicePeriodStartDate le 2017-02-01");
    expect(calls[0]?.url.searchParams.get("$skiptoken")).toBe("page-2");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-02-27-preview");
  });

  test("listInvoices omits unset optional parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new BillingClient({ fetch, subscriptionId: SUB_ID });
    await client.listInvoices();
    expect(calls[0]?.url.searchParams.get("$expand")).toBeNull();
    expect(calls[0]?.url.searchParams.get("$filter")).toBeNull();
    expect(calls[0]?.url.searchParams.get("$skiptoken")).toBeNull();
    expect(calls[0]?.url.searchParams.get("$top")).toBeNull();
  });

  test("getLatestInvoice and getInvoice interpolate their paths", async () => {
    const { fetch, calls } = mockFetch(() => json(INVOICE));
    const client = new BillingClient({ fetch, subscriptionId: SUB_ID });
    const latest = await client.getLatestInvoice();
    expect(latest.properties?.downloadUrl?.url).toBe("https://microsoft.com");
    const named = await client.getInvoice(INVOICE_NAME);
    expect(named.name).toBe(INVOICE_NAME);
    expect(calls[0]?.url.pathname).toBe(`${INVOICE_PATH}/latest`);
    expect(calls[1]?.url.pathname).toBe(`${INVOICE_PATH}/${INVOICE_NAME}`);
    expect(calls[1]?.method).toBe("GET");
    expect(calls[1]?.body).toBeUndefined();
  });

  test("per-call subscriptionId overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json(INVOICE_LIST));
    const client = new BillingClient({ fetch, subscriptionId: "default-sub" });
    await client.listInvoices({}, { subscriptionId: SUB_ID });
    expect(calls[0]?.url.pathname).toBe(INVOICE_PATH);
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(INVOICE)
    );
    const client = new BillingClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getLatestInvoice()).resolves.toEqual(INVOICE);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new BillingClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new BillingClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getInvoice(INVOICE_NAME)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new BillingClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new BillingClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new BillingClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
    const encoded = client.buildUrl("/providers/Microsoft.Billing/operations", {}, { "$filter": "a and b" });
    expect(encoded.origin).toBe("https://management.azure.com");
    expect(encoded.searchParams.get("$filter")).toBe("a and b");
    expect(encoded.searchParams.get("$top")).toBeNull();
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new BillingClient({
      fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      headers: { "X-Trace": "value\r\nX-Injected: 1" },
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(INVOICE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getLatestInvoice();
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("aborts through the caller signal and honours the timeout", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("missing signal"));
          return;
        }
        if (signal.aborted) {
          reject(new Error("aborted"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const callerController = new AbortController();
    const client = new BillingClient({ fetch: hanging, subscriptionId: SUB_ID, maxRetries: 0 });
    const pending = client.listOperations({ signal: callerController.signal });
    callerController.abort();
    await expect(pending).rejects.toThrow("aborted");

    const timedOut = new BillingClient({ fetch: hanging, subscriptionId: SUB_ID, maxRetries: 0, timeoutMs: 5 });
    await expect(timedOut.listOperations()).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("invoices_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(INVOICE));
    const tools = createMcpTools(new BillingClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "invoices_get");
    if (!tool) {
      throw new Error("invoices_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, invoiceName: INVOICE_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(INVOICE));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new BillingClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("invoices_get", { subscriptionId: SUB_ID, invoiceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("invoices_get", { subscriptionId: SUB_ID, invoiceName: INVOICE_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("listing tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/latest") ? json(INVOICE) : json(INVOICE_LIST)
    );
    const server = createMcpServer(new BillingClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("operations_list", {});
    await server.callTool("invoices_list", { subscriptionId: SUB_ID, top: 1 });
    await server.callTool("invoices_get_latest", { subscriptionId: SUB_ID });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.Billing/operations",
      INVOICE_PATH,
      `${INVOICE_PATH}/latest`,
    ]);
    expect(calls[1]?.url.searchParams.get("$top")).toBe("1");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new BillingClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
