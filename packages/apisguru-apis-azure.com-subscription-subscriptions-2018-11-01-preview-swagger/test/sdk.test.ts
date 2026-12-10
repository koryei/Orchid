import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionCreationResult,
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

const CREATED: SubscriptionCreationResult = {
  subscriptionLink: "/subscriptions/d0d6ee57-6530-4fca-93a6-b755a070be35",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/providers/Microsoft.Subscription/createSubscription",
      "POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/providers/Microsoft.Subscription/createSubscription",
      "GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createSubscription posts JSON to the invoice section path", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.createSubscription({
      billingAccountName: "acct",
      billingProfileName: "profile",
      invoiceSectionName: "section",
      body: { displayName: "My Sub", billingProfileId: "/billingProfiles/p", skuId: "001" },
    });
    expect(result).toEqual(CREATED);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/acct/billingProfiles/profile/invoiceSections/section/providers/Microsoft.Subscription/createSubscription"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "My Sub",
      billingProfileId: "/billingProfiles/p",
      skuId: "001",
    });
  });

  test("createCspSubscription encodes the customer name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.createCspSubscription({
      billingAccountName: "acct with space",
      customerName: "customer/1",
      body: { displayName: "CSP Sub", skuId: "002", resellerId: "123" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/acct%20with%20space/customers/customer%2F1/providers/Microsoft.Subscription/createSubscription"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionOperationGet issues GET on the operations path", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const client = createClient({ fetch });
    const result = await client.subscriptionOperationGet({ operationId: "op-1" });
    expect(result).toEqual(CREATED);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Subscription/subscriptionOperations/op-1"
    );
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CREATED)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.subscriptionOperationGet({ operationId: "op-1" })).resolves.toEqual(CREATED);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionOperationGet({ operationId: "op-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "nope" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.subscriptionOperationGet({ operationId: "op-1" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionOperationGet({ operationId: "op-1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Subscription/subscriptionOperations/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.subscriptionOperationGet({ operationId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.subscriptionOperationGet({ operationId: "op-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(3);
    expect(keys).toContain("GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_operation_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CREATED));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_operation_get");
    if (!tool) {
      throw new Error("subscription_operation_get tool missing");
    }
    const result = await tool.handler({ operationId: "op-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CREATED));
  });

  test("subscription_factory_create_subscription validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_factory_create_subscription", {
      billingAccountName: "acct",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("subscription_factory_create_subscription", {
      billingAccountName: "acct",
      billingProfileName: "profile",
      invoiceSectionName: "section",
      body: { displayName: "Sub", billingProfileId: "/billingProfiles/p", skuId: "001" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("subscription_factory_create_csp_subscription returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CREATED)).fetch }));
    const ok = await server.callTool("subscription_factory_create_csp_subscription", {
      billingAccountName: "acct",
      customerName: "customer",
      body: { displayName: "CSP", skuId: "002" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CREATED));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
