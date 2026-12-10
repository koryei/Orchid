import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Subscription,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const SUBSCRIPTION: Subscription = {
  displayName: "Test User-user1@contoso.com",
  id: `/subscriptions/${SUBSCRIPTION_ID}`,
  offerId: "/delegatedProviders/default/offers/TestOffer-0892f99c-8d1c-48d1-a2b3-128a931afc09",
  state: "Enabled",
  subscriptionId: SUBSCRIPTION_ID,
  tenantId: "1e64bce5-9f3b-4add-8be8-e550e05014d0",
};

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions",
      "DELETE /subscriptions/{subscriptionId}",
      "GET /subscriptions/{subscriptionId}",
      "PUT /subscriptions/{subscriptionId}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Subscriptions_List",
      "Subscriptions_Delete",
      "Subscriptions_Get",
      "Subscriptions_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("subscriptionsList expands the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SUBSCRIPTION], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionsList();
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions");
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionsGet sends the bearer token and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION));
    const client = createClient({ fetch, accessToken: "token-value" });
    const subscription = await client.subscriptionsGet({
      subscriptionId: SUBSCRIPTION_ID,
      apiVersion: "2015-11-01-preview",
    });
    expect(subscription.subscriptionId).toBe(SUBSCRIPTION_ID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION_ID}`);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("subscriptionsCreateOrUpdate PUTs the JSON body and decodes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.subscriptionsCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      body: { displayName: SUBSCRIPTION.displayName, state: "Enabled" },
    });
    expect(created.state).toBe("Enabled");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: SUBSCRIPTION.displayName,
      state: "Enabled",
    });
  });

  test("subscriptionsDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.subscriptionsDelete({ subscriptionId: SUBSCRIPTION_ID })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SUBSCRIPTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const subscription = await client.subscriptionsGet({ subscriptionId: SUBSCRIPTION_ID });
    expect(subscription.subscriptionId).toBe(SUBSCRIPTION_ID);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.subscriptionsGet({ subscriptionId: SUBSCRIPTION_ID })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal attempts in path parameters", async () => {
    const client = new OrchidClient();
    await expect(client.subscriptionsGet({ subscriptionId: "../other" })).rejects.toThrow(
      "Invalid path parameter subscriptionId"
    );
    await expect(client.subscriptionsDelete({ subscriptionId: "" })).rejects.toThrow(
      "Invalid path parameter subscriptionId"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.subscriptionsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.subscriptionsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions",
      "GET /subscriptions/{subscriptionId}",
      "DELETE /subscriptions/{subscriptionId}",
      "PUT /subscriptions/{subscriptionId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscriptions_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [SUBSCRIPTION] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_list");
    if (!tool) {
      throw new Error("subscriptions_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [SUBSCRIPTION] });
  });

  test("subscriptions_delete handler reports a no-content result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subscriptions_delete", { subscriptionId: SUBSCRIPTION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("subscriptions_create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriptions_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      body: { state: "Broken" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      body: { displayName: "Test" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
