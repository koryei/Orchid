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

const ACCOUNT = {
  id: "/providers/Microsoft.Billing/billingAccounts/1234",
  name: "1234",
  properties: { displayName: "Test Account", agreementType: "MicrosoftCustomerAgreement" },
  type: "Microsoft.Billing/billingAccounts",
};

const INVOICE = {
  id: "/providers/Microsoft.Billing/billingAccounts/1234/billingProfiles/5678/invoices/1383723",
  name: "1383723",
  properties: { amountDue: { currency: "USD", value: 2000 }, status: "Due" },
  type: "Microsoft.Billing/billingAccounts/billingProfiles/invoices",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(100);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("BillingAccounts_List");
    expect(ids).toContain("BillingProperty_Get");
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.method === "DELETE")).toBe(true);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.method === "PATCH")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("invoke hits the templated path with api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.invoke<typeof ACCOUNT>("BillingAccounts_Get", {
      pathParams: { billingAccountName: "1234" },
      query: { $expand: "address" },
    });
    expect(result).toEqual(ACCOUNT);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Billing/billingAccounts/1234");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01-preview");
    expect(url.searchParams.get("$expand")).toBe("address");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("invoke encodes path parameters and rejects traversal segments", async () => {
    const { fetch, calls } = mockFetch(() => json(INVOICE));
    const client = createClient({ fetch });
    await client.invoke("Invoices_Get", {
      pathParams: { billingAccountName: "12 34", billingProfileName: "56/78", invoiceName: "9" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/12%2034/billingProfiles/56%2F78/invoices/9"
    );
    expect(() =>
      client.invoke("Invoices_Get", {
        pathParams: { billingAccountName: "..", billingProfileName: "p", invoiceName: "i" },
      })
    ).toThrow("traversal blocked");
    expect(() => client.invoke("Invoices_Get", { pathParams: { billingAccountName: "a" } })).toThrow(
      "Missing required path parameter"
    );
  });

  test("invoke sends a JSON body for PUT and PATCH operations", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch });
    const payload = { properties: { displayName: "Renamed" } };
    await client.invoke("BillingAccounts_Update", {
      pathParams: { billingAccountName: "1234" },
      body: payload,
    });
    await client.invoke("BillingProfiles_Create", {
      pathParams: { billingAccountName: "1234", billingProfileName: "5678" },
      body: { properties: { displayName: "Profile" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.method).toBe("PUT");
  });

  test("invokeAll follows nextLink continuation pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [ACCOUNT], nextLink: "https://management.azure.com/providers/Microsoft.Billing/billingAccounts?page=2" })
        : json({ value: [{ ...ACCOUNT, name: "5678" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.invokeAll<typeof ACCOUNT>("BillingAccounts_List");
    expect(all).toHaveLength(2);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.invoke("BillingAccounts_Get", { pathParams: { billingAccountName: "1234" } })
    ).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.invoke("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.invoke("Operations_List")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, unsupported protocols and unknown operations", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.invoke("Operations_List")).rejects.toThrow("Malformed JSON response");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.Billing/operations")).toThrow("Unsupported protocol");
    expect(() => client.invoke("Does_Not_Exist")).toThrow("Unknown operationId");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.invoke("Operations_List", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(100);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(100);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const invoiceTool = MCP_TOOLS.find((tool) => tool.operationId === "Invoices_Get");
    expect(invoiceTool?.inputSchema.safeParse({ pathParams: { billingAccountName: "a" } }).success).toBe(false);
    expect(
      invoiceTool?.inputSchema.safeParse({
        pathParams: { billingAccountName: "a", billingProfileName: "b", invoiceName: "c" },
      }).success
    ).toBe(true);
  });

  test("handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "BillingAccounts_Get");
    if (!tool) {
      throw new Error("BillingAccounts_Get tool missing");
    }
    const result = await tool.handler({ pathParams: { billingAccountName: "1234" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Billing/billingAccounts/1234");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("billing_accounts_get", { pathParams: {} });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("billing_accounts_get", { pathParams: { billingAccountName: "1234" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("post tool forwards the body, listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Valid", suggestedAddresses: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("address_validate", {
      body: { addressLine1: "1 Microsoft Way", city: "Redmond" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ addressLine1: "1 Microsoft Way", city: "Redmond" }));
    expect(server.listTools()).toHaveLength(100);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("delete tool returns null for an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "BillingRoleAssignments_DeleteByBillingAccount");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler({
      pathParams: { billingAccountName: "1234", billingRoleAssignmentName: "abc" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
