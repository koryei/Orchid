import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionCreationResult,
  type SubscriptionOperationListResult,
} from "../src/client";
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

const CREATED: SubscriptionCreationResult = {
  subscriptionLink: "/subscriptions/c03acf6e-5295-44c2-92d3-cb1daa4c701c",
};

const OPERATIONS: SubscriptionOperationListResult = {
  value: [
    {
      id: "/providers/Microsoft.Subscription/subscriptionOperations/c03acf6e-5295-44c2-92d3-cb1daa4c701c",
      status: "Pending",
      statusDetail: "Subscription Creation in Progress",
    },
  ],
};

const CREATE_PATH =
  "/providers/Microsoft.Billing/enrollmentAccounts/73f8ab6e-cfa0-42be-b886-be6e77c2980c/providers/Microsoft.Subscription/createSubscription";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountName}/providers/Microsoft.Subscription/createSubscription",
      "GET /providers/Microsoft.Subscription/subscriptionOperations",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createSubscriptionInEnrollmentAccount posts the creation parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const client = new OrchidClient({ fetch });
    const result = await client.createSubscriptionInEnrollmentAccount({
      enrollmentAccountName: "73f8ab6e-cfa0-42be-b886-be6e77c2980c",
      body: {
        displayName: "New Subscription",
        offerType: "MS-AZR-0017P",
        owners: [{ objectId: "principal-id" }],
      },
    });
    expect(result).toEqual(CREATED);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(call?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CREATE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      displayName: "New Subscription",
      offerType: "MS-AZR-0017P",
      owners: [{ objectId: "principal-id" }],
    });
  });

  test("createSubscriptionInEnrollmentAccount encodes path params and sends auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.createSubscriptionInEnrollmentAccount({
      enrollmentAccountName: "acct 1",
      body: {},
      apiVersion: "2018-03-01-preview",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/enrollmentAccounts/acct%201/providers/Microsoft.Subscription/createSubscription"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("subscriptionOperationsList gets the pending operations", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionOperationsList();
    expect(result).toEqual(OPERATIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/providers/Microsoft.Subscription/subscriptionOperations");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("returns the accepted 202 body and retries 429 honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(CREATED, 202, { Location: "/providers/Microsoft.Subscription/subscriptionOperations/1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.createSubscriptionInEnrollmentAccount({
      enrollmentAccountName: "acct",
      body: { displayName: "Sub" },
    });
    expect(result).toEqual(CREATED);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionOperationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.subscriptionOperationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionOperationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/providers/Microsoft.Subscription/subscriptionOperations")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.createSubscriptionInEnrollmentAccount({ enrollmentAccountName: "", body: {} })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.subscriptionOperationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.subscriptionOperationsList({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(2);
    expect(keys).toContain(
      "POST /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountName}/providers/Microsoft.Subscription/createSubscription"
    );
    expect(keys).toContain("GET /providers/Microsoft.Subscription/subscriptionOperations");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_operations_list");
    if (!tool) {
      throw new Error("subscription_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
    expect(calls[0]?.method).toBe("GET");
  });

  test("create_subscription_in_enrollment_account validates input and executes", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_subscription_in_enrollment_account", {
      enrollmentAccountName: "acct",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("create_subscription_in_enrollment_account", {
      enrollmentAccountName: "acct",
      body: { displayName: "Sub", offerType: "MS-AZR-0148P", owners: [{ objectId: "owner-id" }] },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CREATED));
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "Sub",
      offerType: "MS-AZR-0148P",
      owners: [{ objectId: "owner-id" }],
    });
  });

  test("reports HTTP failures and unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("subscription_operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
