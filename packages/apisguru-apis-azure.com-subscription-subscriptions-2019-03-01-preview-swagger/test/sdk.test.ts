import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CanceledSubscriptionId,
  type EnabledSubscriptionId,
  type FetchLike,
  type RenamedSubscriptionId,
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

const CANCELED: CanceledSubscriptionId = { value: "83aa47df-e3e9-49ff-877b-94304bf3d3ad" };
const ENABLED: EnabledSubscriptionId = { value: "7948bcee-488c-47ce-941c-38e20ede803d" };
const RENAMED: RenamedSubscriptionId = { value: "83aa47df-e3e9-49ff-877b-94304bf3d3ad" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("subscriptionsCancel posts to the cancel path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(CANCELED));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionsCancel({ subscriptionId: "sub-id" });
    expect(result).toEqual(CANCELED);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-id/providers/Microsoft.Subscription/cancel");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionsEnable interpolates and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(ENABLED));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.subscriptionsEnable({ subscriptionId: "sub id" });
    expect(result).toEqual(ENABLED);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Subscription/enable");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("subscriptionsRename sends the SubscriptionName body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(RENAMED));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionsRename({
      subscriptionId: "sub",
      subscriptionName: "My New Subscription",
      apiVersion: "2019-03-01-preview",
    });
    expect(result).toEqual(RENAMED);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ subscriptionName: "My New Subscription" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Subscription/rename"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CANCELED)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.subscriptionsCancel({ subscriptionId: "sub" })).resolves.toEqual(CANCELED);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionsEnable({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.subscriptionsCancel({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionsEnable({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Subscription/cancel")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.subscriptionsCancel({ subscriptionId: "" })).toThrow(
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
      client.subscriptionsCancel({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscriptions_cancel handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CANCELED));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_cancel");
    if (!tool) {
      throw new Error("subscriptions_cancel tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CANCELED));
  });

  test("subscriptions_rename validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriptions_rename", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("subscriptions_rename", {
      subscriptionId: "sub",
      subscriptionName: "renamed",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("subscriptions_enable returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ENABLED)).fetch }));
    const ok = await server.callTool("subscriptions_enable", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ENABLED));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });

  test("subscriptions_cancel handler serializes an empty response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_cancel");
    if (!tool) {
      throw new Error("subscriptions_cancel tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", apiVersion: "2019-03-01-preview" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
