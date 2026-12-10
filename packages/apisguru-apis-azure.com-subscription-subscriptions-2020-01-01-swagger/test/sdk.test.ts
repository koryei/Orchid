import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB_ID = "83aa47df-e3e9-49ff-877b-94304bf3d3ad";
const BILLING_ACCOUNT = "0aa27f2b-ec7f-5a65-71f6-a5ff0897bd55:ae0dae1e";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/providers/Microsoft.Subscription/createSubscription`,
      `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/providers/Microsoft.Subscription/createSubscription`,
      `POST /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountName}/providers/Microsoft.Subscription/createSubscription`,
      "GET /providers/Microsoft.Subscription/operations",
      "GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}",
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel`,
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable`,
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename`,
    ]);
    expect(new Set(keys).size).toBe(8);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and bearer auth to the management host", async () => {
    const payload = { value: [{ name: "Microsoft.Subscription/createOperation/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Subscription/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSubscriptionOperation encodes the operation id in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriptionLink: "/subscriptions/abc" }));
    const client = createClient({ fetch, apiVersion: "2019-10-01-preview" });
    const result = await client.getSubscriptionOperation("e4b8d068-f574-462a-a76f-6fa0afc613c9");
    expect(result.subscriptionLink).toBe("/subscriptions/abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Subscription/subscriptionOperations/e4b8d068-f574-462a-a76f-6fa0afc613c9"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-10-01-preview");
  });

  test("cancelSubscription and enableSubscription post with no body", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/cancel") ? json({ value: SUB_ID }) : json({ value: "enabled-id" })
    );
    const client = new OrchidClient({ fetch });
    const canceled = await client.cancelSubscription(SUB_ID);
    const enabled = await client.enableSubscription(SUB_ID);
    expect(canceled.value).toBe(SUB_ID);
    expect(enabled.value).toBe("enabled-id");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Subscription/cancel`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Subscription/enable`
    );
  });

  test("renameSubscription serializes the subscription name as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: SUB_ID }));
    const client = new OrchidClient({ fetch });
    const result = await client.renameSubscription(SUB_ID, { subscriptionName: "renamed" });
    expect(result.value).toBe(SUB_ID);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ subscriptionName: "renamed" });
  });

  test("createSubscription builds the invoice section path and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriptionLink: "/subscriptions/new" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createSubscription(BILLING_ACCOUNT, "27VR-HDWX-BG7-TGB", "JGF7-NSBG-PJA-TGB", {
      displayName: "My sub",
      skuId: "001",
      owner: { objectId: "principal-id" },
    });
    expect(result.subscriptionLink).toBe("/subscriptions/new");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${encodeURIComponent(BILLING_ACCOUNT)}/billingProfiles/27VR-HDWX-BG7-TGB/invoiceSections/JGF7-NSBG-PJA-TGB/providers/Microsoft.Subscription/createSubscription`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "My sub",
      skuId: "001",
      owner: { objectId: "principal-id" },
    });
  });

  test("createCspSubscription and createSubscriptionInEnrollmentAccount hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriptionLink: "/subscriptions/x" }));
    const client = new OrchidClient({ fetch });
    await client.createCspSubscription(BILLING_ACCOUNT, "customer-id", { displayName: "csp", skuId: "001" });
    await client.createSubscriptionInEnrollmentAccount("73f8ab6e-cfa0-42be-b886-be6e77c2980c", {
      displayName: "ea",
      offerType: "MS-AZR-0017P",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${encodeURIComponent(BILLING_ACCOUNT)}/customers/customer-id/providers/Microsoft.Subscription/createSubscription`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/enrollmentAccounts/73f8ab6e-cfa0-42be-b886-be6e77c2980c/providers/Microsoft.Subscription/createSubscription"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.cancelSubscription(SUB_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Subscription/operations")).toThrow(
      "Unsupported protocol"
    );
    const traversal = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => traversal.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("rename_subscription validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("rename_subscription", { subscriptionId: SUB_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("rename_subscription", {
      subscriptionId: SUB_ID,
      subscriptionName: "next",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("every tool handler dispatches to its SDK operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "ok" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const inputs: Record<string, unknown> = {
      create_subscription: {
        billingAccountName: "acct",
        billingProfileName: "profile",
        invoiceSectionName: "section",
      },
      create_csp_subscription: { billingAccountName: "acct", customerName: "cust", displayName: "n", skuId: "001" },
      create_subscription_in_enrollment_account: { enrollmentAccountName: "enroll" },
      list_operations: {},
      get_subscription_operation: { operationId: "op-1" },
      cancel_subscription: { subscriptionId: SUB_ID },
      enable_subscription: { subscriptionId: SUB_ID },
      rename_subscription: { subscriptionId: SUB_ID, subscriptionName: "next" },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(tools.length);
    expect(calls.map((call) => call.method)).toEqual([
      "POST",
      "POST",
      "POST",
      "GET",
      "GET",
      "POST",
      "POST",
      "POST",
    ]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
