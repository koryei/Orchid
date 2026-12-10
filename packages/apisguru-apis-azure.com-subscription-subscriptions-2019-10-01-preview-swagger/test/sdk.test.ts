import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const SUB_ID = "83aa47df-e3e9-49ff-877b-94304bf3d3ad";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Azure Subscription API", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/providers/Microsoft.Subscription/createSubscription",
      "POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/providers/Microsoft.Subscription/createSubscription",
      "POST /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountName}/providers/Microsoft.Subscription/createSubscription",
      "GET /providers/Microsoft.Subscription/operations",
      "GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("expandPath encodes path parameters and rejects missing ones", () => {
    expect(
      expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel", { subscriptionId: SUB_ID })
    ).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Subscription/cancel`);
    expect(expandPath("/a/{name}", { name: "x/y z" })).toBe("/a/x%2Fy%20z");
    expect(() => expandPath("/a/{name}")).toThrow('Missing path parameter "name"');
    expect(() => expandPath("/a/{name}", { name: "" })).toThrow('Path parameter "name" must not be empty');
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations endpoint with api-version and bearer auth", async () => {
    const payload = {
      value: [{ name: "Microsoft.Subscription/createOperation/action", display: { provider: "Microsoft Subscription" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, bearerToken: "token-123" });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Subscription/operations");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.body).toBeNull();
  });

  test("createSubscription posts the creation body to the invoice section path", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriptionLink: "/subscriptions/c03acf6e" }, 200));
    const client = createClient({ fetch });
    const result = await client.createSubscription("ba-1", "bp-1", "is-1", {
      displayName: "My Sub",
      skuId: "001",
      owner: { objectId: "principal-1" },
    });
    expect(result).toEqual({ subscriptionLink: "/subscriptions/c03acf6e" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/ba-1/billingProfiles/bp-1/invoiceSections/is-1/providers/Microsoft.Subscription/createSubscription"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "My Sub",
      skuId: "001",
      owner: { objectId: "principal-1" },
    });
  });

  test("createCspSubscription and createSubscriptionInEnrollmentAccount target their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriptionLink: "/subscriptions/x" }));
    const client = new OrchidClient({ fetch });
    await client.createCspSubscription("ba-2", "cust-1", { displayName: "CSP", skuId: "002", resellerId: "mpn" });
    await client.createSubscriptionInEnrollmentAccount("ea-1", {
      displayName: "EA",
      offerType: "MS-AZR-0017P",
      owners: [{ objectId: "p-1" }],
    });
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/ba-2/customers/cust-1/providers/Microsoft.Subscription/createSubscription"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "CSP", skuId: "002", resellerId: "mpn" });
    expect(second.pathname).toBe(
      "/providers/Microsoft.Billing/enrollmentAccounts/ea-1/providers/Microsoft.Subscription/createSubscription"
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      displayName: "EA",
      offerType: "MS-AZR-0017P",
      owners: [{ objectId: "p-1" }],
    });
  });

  test("subscriptionOperationGet, cancel, enable and rename map to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => json({ value: url.pathname }));
    const client = new OrchidClient({ fetch });
    await client.subscriptionOperationGet("op-1");
    await client.cancel(SUB_ID);
    await client.enable(SUB_ID);
    await client.rename(SUB_ID, { subscriptionName: "renamed" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/providers/Microsoft.Subscription/subscriptionOperations/op-1",
      `/subscriptions/${SUB_ID}/providers/Microsoft.Subscription/cancel`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Subscription/enable`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Subscription/rename`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "POST", "POST"]);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ subscriptionName: "renamed" });
  });

  test("accepts 202 accepted responses and exposes the long-running-operation handle", async () => {
    const { fetch } = mockFetch(() =>
      json({}, 202, {
        Location: "https://management.azure.com/providers/Microsoft.Subscription/subscriptionOperations/op-9",
        "Retry-After": "8",
      })
    );
    const client = new OrchidClient({ fetch });
    const outcome = await client.cancel(SUB_ID);
    expect(outcome).toEqual({
      accepted: true,
      location: "https://management.azure.com/providers/Microsoft.Subscription/subscriptionOperations/op-9",
      retryAfterMs: 8_000,
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: SUB_ID })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.enable(SUB_ID)).resolves.toEqual({ value: SUB_ID });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized", message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps every path on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Subscription/operations")).toThrow("Unsupported protocol");
    const other = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(other.buildUrl("https://evil.test/steal").origin).toBe("https://management.azure.com");
    expect(other.buildUrl("//evil.test/../../steal").origin).toBe("https://management.azure.com");
    expect(other.buildUrl("//evil.test/../../steal").pathname.startsWith("//evil.test")).toBe(false);
  });

  test("blocks CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    const viaToken = new OrchidClient({ fetch, maxRetries: 0, bearerToken: "a\r\nX-Evil: 1" });
    await expect(viaToken.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Subscription/createOperation/action" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.Subscription/createOperation/action"}]}');
  });

  test("subscription_cancel handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_cancel", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("subscription_cancel", { subscriptionId: SUB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Subscription/cancel`
    );
  });

  test("subscription_rename handler posts the new name", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: SUB_ID }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subscription_rename", { subscriptionId: SUB_ID, subscriptionName: "newname" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ subscriptionName: "newname" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
