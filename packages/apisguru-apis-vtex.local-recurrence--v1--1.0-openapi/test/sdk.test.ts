import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const item = {
  frequency: { interval: 1, periodicity: "monthly" },
  quantity: 2,
  seller: "1",
  shippingAddressId: "-1461618656161",
  sku: "20",
};

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions",
      "PUT /subscriptions",
      "GET /subscriptions/me",
      "GET /subscriptions/settings",
      "PUT /subscriptions/settings",
      "GET /subscriptions/{recurrenceId}",
      "PATCH /subscriptions/{recurrenceId}",
      "GET /subscriptions/{recurrenceId}/addresses",
      "POST /subscriptions/{recurrenceId}/items",
      "PATCH /subscriptions/{recurrenceId}/reindex",
      "GET /subscriptions/{recurrenceid}/accounts",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
  });
});

describe("OrchidClient", () => {
  test("getSubscriptions forwards filters and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "abc" }]));
    const client = createClient({ fetch, appKey: "key", appToken: "token" });
    const result = await client.getSubscriptions({
      email: "user@vtex.com.br",
      cycleStatus: "failed",
    });
    expect(result).toEqual([{ id: "abc" }]);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/subscriptions");
    expect(url.searchParams.get("email")).toBe("user@vtex.com.br");
    expect(url.searchParams.get("cycleStatus")).toBe("failed");
    expect(call?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(call?.headers.get("X-VTEX-API-AppToken")).toBe("token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("updateSubscription sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const body = {
      deliveryDay: 26,
      deliveryWeekday: "Friday",
      email: "user@vtex.com.br",
      items: [item],
      paymentAccountId: "87FE21B06C0D42908D31A5B11E6FC043",
    };
    await client.updateSubscription(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("path parameters are encoded and never escape the origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getSubscription("../../etc/passwd");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/subscriptions/..%2F..%2Fetc%2Fpasswd");
  });

  test("addItem posts an array of items to the items endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://vtex.local/api" });
    await client.addItem("rec-1", [item]);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/subscriptions/rec-1/items");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([item]);
  });

  test("every endpoint method issues the documented verb and path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getSelfSubscription();
    await client.getSettings();
    await client.updateSettings({ salesChannel: "1", defaultSLA: "Normal" });
    await client.updateSubscriptionPartial("rec-2", {
      deliveryDay: 18,
      deliveryWeekday: "Monday",
      status: "inactive",
    });
    await client.getAddresses("rec-2");
    await client.reindex("rec-2", [{ frequency: { interval: 1, periodicity: "yearly" } }]);
    await client.getPaymentAccounts("rec-2");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /subscriptions/me",
      "GET /subscriptions/settings",
      "PUT /subscriptions/settings",
      "PATCH /subscriptions/rec-2",
      "GET /subscriptions/rec-2/addresses",
      "PATCH /subscriptions/rec-2/reindex",
      "GET /subscriptions/rec-2/accounts",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSettings()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSelfSubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPaymentAccounts("rec-3")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSettings()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSettings({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, appKey: "a\r\nb" });
    await expect(client.getSettings()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("drops prototype-polluting keys from serialized bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"salesChannel":"1","defaultSLA":"Normal","__proto__":{"x":1}}');
    await client.updateSettings(polluted);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.keys(sent).sort()).toEqual(["defaultSLA", "salesChannel"]);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_subscriptions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "abc" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_subscriptions");
    if (!tool) {
      throw new Error("get_subscriptions tool missing");
    }
    const result = await tool.handler({ email: "user@vtex.com.br" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":"abc"}]');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("email")).toBe("user@vtex.com.br");
  });

  test("handlers validate input and map HTTP failures to tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_subscription_by_id", { recurrenceId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_subscription_by_id", { recurrenceId: "rec-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("mutating tools forward their payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const added = await server.callTool("add_subscription_item", {
      recurrenceId: "rec-9",
      items: [item],
    });
    expect(added.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/rec-9/items");

    const reindexed = await server.callTool("reindex_subscription", {
      recurrenceId: "rec-9",
      frequency: { interval: 1, periodicity: "yearly" },
    });
    expect(reindexed.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "[]")).toEqual([
      { frequency: { interval: 1, periodicity: "yearly" } },
    ]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
