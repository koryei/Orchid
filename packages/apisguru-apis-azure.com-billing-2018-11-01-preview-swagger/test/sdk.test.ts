import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BillingClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const ACCOUNT = "11111111-2222-3333-4444-555555555555";
const PROFILE = "00000000-1111-2222-3333-444444444444";
const SECTION = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const SUBSCRIPTION = "99999999-8888-7777-6666-555555555555";

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(85);
    expect(keys).toContain("GET /providers/Microsoft.Billing/billingAccounts");
    expect(keys).toContain("GET /providers/Microsoft.Billing/transfers/{transferName}/");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingAccounts/default/lineOfCredit/default"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes placeholders and rejects traversal or missing values", () => {
    expect(
      fillPath("/providers/Microsoft.Billing/billingAccounts/{billingAccountName}", {
        billingAccountName: ACCOUNT,
      })
    ).toBe(`/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}`);
    expect(() =>
      fillPath("/providers/Microsoft.Billing/billingAccounts/{billingAccountName}", {})
    ).toThrow("Missing path parameter: billingAccountName");
    expect(() =>
      fillPath("/providers/Microsoft.Billing/billingAccounts/{billingAccountName}", {
        billingAccountName: "../secrets",
      })
    ).toThrow("Path traversal segment rejected");
  });
});

describe("BillingClient", () => {
  test("request targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "account" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new BillingClient({ fetch, token: "secret-token" });
    const result = await client.request<typeof payload>("BillingAccounts_List", {
      query: { $expand: "billingProfiles" },
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Billing/billingAccounts");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    expect(url.searchParams.get("$expand")).toBe("billingProfiles");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("encodes path segments and forwards required query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.request("Transactions_ListByBillingProfileName", {
      pathParams: { billingAccountName: ACCOUNT, billingProfileName: PROFILE },
      query: { startDate: "2018-04-01", endDate: "2018-05-30", $filter: "properties/kind eq 'Reservation'" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/billingProfiles/${PROFILE}/transactions`
    );
    expect(url.searchParams.get("startDate")).toBe("2018-04-01");
    expect(url.searchParams.get("endDate")).toBe("2018-05-30");
    expect(url.searchParams.get("$filter")).toBe("properties/kind eq 'Reservation'");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
  });

  test("sends a JSON body for PATCH and PUT operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "account" }));
    const client = new BillingClient({ fetch });
    const body = { properties: { displayName: "Renamed" } };
    await client.request("BillingAccounts_Update", {
      pathParams: { billingAccountName: ACCOUNT },
      body,
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    await client.request("Policies_Update", {
      pathParams: { billingAccountName: ACCOUNT, billingProfileName: PROFILE },
      body: { properties: { marketplacePurchasesAllowed: false } },
    });
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/billingProfiles/${PROFILE}/policies/default`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new BillingClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("Operations_List")).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new BillingClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.request("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
      expect(error.operationId).toBe("Operations_List");
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, unsupported protocols and unknown operations", async () => {
    const malformed = new BillingClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.request("Operations_List")).rejects.toThrow("Malformed JSON response");

    expect(() => new BillingClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new BillingClient().request("Does_Not_Exist")).toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new BillingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("required query parameters are enforced by the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Invoices_ListByBillingProfile");
    if (!tool) {
      throw new Error("Invoices_ListByBillingProfile tool missing");
    }
    const missing = tool.inputSchema.safeParse({
      billingAccountName: ACCOUNT,
      billingProfileName: PROFILE,
    });
    expect(missing.success).toBe(false);
    const complete = tool.inputSchema.safeParse({
      billingAccountName: ACCOUNT,
      billingProfileName: PROFILE,
      periodStartDate: "2018-01-01",
      periodEndDate: "2018-06-30",
    });
    expect(complete.success).toBe(true);
  });

  test("tools report HTTP failures and unknown tools as errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new BillingClient({ fetch }));
    const failure = await server.callTool("billing_accounts_get", { billingAccountName: ACCOUNT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("billing_role_assignments_add_by_billing_profile_name forwards the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }, 201));
    const server = createMcpServer(new BillingClient({ fetch }));
    const result = await server.callTool("billing_role_assignments_add_by_billing_profile_name", {
      billingAccountName: ACCOUNT,
      billingProfileName: PROFILE,
      body: { principalId: "p-1", billingRoleDefinitionId: "rd-1" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/billingProfiles/${PROFILE}/providers/Microsoft.Billing/createBillingRoleAssignment`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      principalId: "p-1",
      billingRoleDefinitionId: "rd-1",
    });
  });

  test("billing_subscriptions_transfer issues a POST with the invoice section path", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { billingSubscriptionName: "sub" } }));
    const tools = createMcpTools(new BillingClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "BillingSubscriptions_Transfer");
    if (!tool) {
      throw new Error("BillingSubscriptions_Transfer tool missing");
    }
    const result = await tool.handler({
      billingAccountName: ACCOUNT,
      invoiceSectionName: SECTION,
      billingSubscriptionName: SUBSCRIPTION,
      body: { destinationInvoiceSectionId: SECTION },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/invoiceSections/${SECTION}/billingSubscriptions/${SUBSCRIPTION}/transfer`
    );
  });
});
