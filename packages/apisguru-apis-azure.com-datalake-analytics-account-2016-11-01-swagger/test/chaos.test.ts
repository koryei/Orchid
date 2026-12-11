import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataLakeAnalyticsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageContainer,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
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

function empty(status: number): Response {
  return new Response(null, { status });
}

function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === null || signal === undefined) {
        reject(new Error("missing abort signal"));
        return;
      }
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
}

const SUBSCRIPTION = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const GROUP = "contosorg";
const ACCOUNT = "contosoadla";

describe("chaos: 429 rate limiting", () => {
  test("retries 429 with Retry-After seconds then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0.01" }) : json({ value: [{ name: ACCOUNT }] })
    );
    const client = new DataLakeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = performance.now();
    const result = await client.listAccounts(SUBSCRIPTION);
    expect(result.value?.[0]?.name).toBe(ACCOUNT);
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeGreaterThanOrEqual(5);
  });

  test("honours HTTP-date Retry-After headers", async () => {
    const retryAt = new Date(Date.now() + 30).toUTCString();
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": retryAt }) : json({ name: ACCOUNT })
    );
    const client = new DataLakeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getAccount(SUBSCRIPTION, GROUP, ACCOUNT)).resolves.toEqual({ name: ACCOUNT });
    expect(calls).toHaveLength(2);
  });

  test("exhausts retries and surfaces the final 429 as ApiError", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const client = new DataLakeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(calls).toHaveLength(4);
  });

  test("caps hostile Retry-After values so backoff cannot hang the client", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "86400" }) : json({ value: [] })
    );
    const client = new DataLakeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await client.listOperations();
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(5_000);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} then resolves`, async () => {
      const { fetch, calls } = mockFetch((_url, _init, call) =>
        call < 3 ? json({ message: "upstream" }, status) : json({ value: [{ name: ACCOUNT }] })
      );
      const client = new DataLakeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
      const result = await client.listAccountsByResourceGroup(SUBSCRIPTION, GROUP);
      expect(result.value).toHaveLength(1);
      expect(calls).toHaveLength(3);
    });
  }

  test("does not retry non-retryable 400 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new DataLakeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 5 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    expect(calls).toHaveLength(1);
  });

  test("retries network failures and reports the last redacted error", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        throw new Error("socket hang up");
      }
      return json({ value: [] });
    });
    const client = new DataLakeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => {
      throw new Error("ECONNRESET");
    });
    const failingClient = new DataLakeAnalyticsClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(failingClient.listOperations()).rejects.toThrow("ECONNRESET");
    expect(failing.calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request via the per-attempt timeout", async () => {
    const client = new DataLakeAnalyticsClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    const slow = hangingFetch();
    let call = 0;
    const flaky: FetchLike = async (input, init) => {
      call += 1;
      if (call === 1) {
        return slow(input, init);
      }
      return json({ value: [] });
    };
    const client = new DataLakeAnalyticsClient({ fetch: flaky, timeoutMs: 10, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(call).toBe(2);
  });

  test("caller AbortSignal cancels the request immediately", async () => {
    const controller = new AbortController();
    const client = new DataLakeAnalyticsClient({ fetch: hangingFetch(), timeoutMs: 10_000, maxRetries: 0 });
    const pending = client.listOperations({ signal: controller.signal });
    controller.abort();
    const error = await pending.catch((err: unknown) => err);
    expect((error as Error).name).toBe("AbortError");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 2xx response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json"));
    const client = new DataLakeAnalyticsClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("keeps malformed JSON error bodies as redacted text", async () => {
    const { fetch } = mockFetch(() => new Response("<html>gateway</html>", { status: 500 }));
    const client = new DataLakeAnalyticsClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("handles 204 empty responses for DELETE operations", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = createClient({ fetch });
    await expect(client.deleteAccount(SUBSCRIPTION, GROUP, ACCOUNT)).resolves.toBeUndefined();
    await expect(client.deleteFirewallRule(SUBSCRIPTION, GROUP, ACCOUNT, "rule")).resolves.toBeUndefined();
    await expect(client.deleteStorageAccount(SUBSCRIPTION, GROUP, ACCOUNT, "storage")).resolves.toBeUndefined();
    await expect(client.updateStorageAccount(SUBSCRIPTION, GROUP, ACCOUNT, "storage", {})).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE", "DELETE", "PATCH"]);
  });

  test("truncated JSON bodies are rejected rather than silently accepted", async () => {
    const { fetch } = mockFetch(() => new Response('{"value":[{"name":"a"'));
    const client = new DataLakeAnalyticsClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: OAuth refresh race", () => {
  test("concurrent 401 responses trigger exactly one token refresh", async () => {
    let refreshed = 0;
    let issued = 0;
    const { fetch, calls } = mockFetch(async (_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer expired") {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return json({ message: "expired" }, 401);
      }
      return json({ value: [] });
    });
    const client = new DataLakeAnalyticsClient({
      fetch,
      token: "expired",
      refreshToken: async () => {
        refreshed += 1;
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `fresh-${issued}`;
      },
    });
    await Promise.all(Array.from({ length: 12 }, () => client.listOperations()));
    expect(refreshed).toBe(1);
    const fresh = calls.filter((call) => call.headers.get("Authorization")?.startsWith("Bearer fresh-"));
    expect(fresh).toHaveLength(12);
  });

  test("a failed refresh surfaces as a 401 ApiError without retrying forever", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new DataLakeAnalyticsClient({
      fetch,
      token: "expired",
      refreshToken: async () => {
        throw new Error("refresh denied Bearer super-secret");
      },
      maxRetries: 2,
    });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(String(error.body)).not.toContain("super-secret");
    }
    expect(calls).toHaveLength(1);
  });

  test("second 401 after a refresh is not refreshed again", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ message: "still unauthorized" }, 401));
    const client = new DataLakeAnalyticsClient({
      fetch,
      token: "expired",
      refreshToken: async () => {
        refreshes += 1;
        return "fresh";
      },
    });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("refreshed tokens are reused by later independent requests", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer expired" ? json({ message: "expired" }, 401) : json({ value: [] });
    });
    const client = new DataLakeAnalyticsClient({
      fetch,
      token: "expired",
      refreshToken: async () => "rotated",
    });
    await client.listOperations();
    await client.listOperations();
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer expired",
      "Bearer rotated",
      "Bearer rotated",
    ]);
  });
});

describe("chaos: stateful mock HTTP server", () => {
  test("tracks account lifecycle across create, get, update and delete", async () => {
    const store = new Map<string, Record<string, unknown>>();
    const { fetch, calls } = mockFetch((url, init) => {
      const name = url.pathname.split("/").pop() ?? "";
      const method = init?.method ?? "GET";
      if (method === "PUT") {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        const created = { name, ...body };
        store.set(name, created);
        return json(created, 201);
      }
      if (method === "PATCH") {
        const existing = store.get(name) ?? { name };
        const merged = { ...existing, ...(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>) };
        store.set(name, merged);
        return json(merged);
      }
      if (method === "DELETE") {
        store.delete(name);
        return empty(200);
      }
      const found = store.get(name);
      return found === undefined ? json({ message: "not found" }, 404) : json(found);
    });
    const client = new DataLakeAnalyticsClient({ fetch, maxRetries: 0 });
    await client.createAccount(SUBSCRIPTION, GROUP, ACCOUNT, {
      location: "eastus2",
      properties: { defaultDataLakeStoreAccount: "adls", dataLakeStoreAccounts: [{ name: "adls" }] },
    });
    await expect(client.getAccount(SUBSCRIPTION, GROUP, ACCOUNT)).resolves.toMatchObject({ name: ACCOUNT });
    await client.updateAccount(SUBSCRIPTION, GROUP, ACCOUNT, { tags: { env: "chaos" } });
    await expect(client.getAccount(SUBSCRIPTION, GROUP, ACCOUNT)).resolves.toMatchObject({ tags: { env: "chaos" } });
    await client.deleteAccount(SUBSCRIPTION, GROUP, ACCOUNT);
    const gone = await client.getAccount(SUBSCRIPTION, GROUP, ACCOUNT).catch((err: unknown) => err);
    expect(gone instanceof ApiError).toBe(true);
    if (gone instanceof ApiError) {
      expect(gone.status).toBe(404);
    }
    expect(calls).toHaveLength(6);
  });

  test("storage container and SAS token flows stay consistent", async () => {
    const container: StorageContainer = { name: "test_container", properties: { lastModifiedTime: "2017-04-14" } };
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "POST") {
        return json({ value: [{ accessToken: `sas-${url.pathname.length}` }] });
      }
      if (url.pathname.endsWith("/containers")) {
        return json({ value: [container] });
      }
      return json(container);
    });
    const client = new DataLakeAnalyticsClient({ fetch });
    const containers = await client.listStorageContainers(SUBSCRIPTION, GROUP, ACCOUNT, "storage");
    expect(containers.value?.[0]?.name).toBe("test_container");
    const single = await client.getStorageContainer(SUBSCRIPTION, GROUP, ACCOUNT, "storage", "test_container");
    expect(single.properties?.lastModifiedTime).toBe("2017-04-14");
    const tokens = await client.listSasTokens(SUBSCRIPTION, GROUP, ACCOUNT, "storage", "test_container");
    expect(tokens.value?.[0]?.accessToken?.startsWith("sas-")).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "POST"]);
  });
});

describe("chaos: MCP edge cases", () => {
  test("maps transient outages to successful tool results after retries", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 503) : json({ value: [{ name: "op" }] })
    );
    const server = createMcpServer(new DataLakeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("rejects malformed tool input and unknown tools without throwing", async () => {
    const server = createMcpServer(new DataLakeAnalyticsClient({ fetch: mockFetch(() => json({})).fetch }));
    const wrongType = await server.callTool("accounts_list", { subscriptionId: 42 });
    expect(wrongType.isError).toBe(true);
    const extra = await server.callTool("operations_list", { extra: true });
    expect(extra.isError).toBe(true);
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("every MCP tool exposes a strict schema and executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ totally: "unexpected" }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("tool handlers surface redacted error text for hostile upstream messages", async () => {
    const server = createMcpServer(
      new DataLakeAnalyticsClient({
        fetch: mockFetch(() => json({ message: "denied Bearer abc.def.ghi" }, 403)).fetch,
        maxRetries: 0,
      })
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("403:");
    expect(result.content[0]?.text).not.toContain("abc.def.ghi");
  });

  test("firewall rule create requires both IP bounds", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rule" }));
    const tools = createMcpTools(new DataLakeAnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "firewall_rules_create_or_update");
    if (!tool) {
      throw new Error("firewall_rules_create_or_update tool missing");
    }
    const missing = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      firewallRuleName: "rule",
      body: { properties: { startIpAddress: "1.1.1.1" } },
    });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: parity and helper sanity", () => {
  test("SDK endpoint manifest has no duplicate method/path pairs", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(31);
  });

  test("query parameters are omitted when empty and encoded when hostile", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new DataLakeAnalyticsClient({ fetch });
    await client.listAccounts(SUBSCRIPTION, { filter: "", top: undefined, skip: 0, count: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.searchParams.has("$count")).toBe(true);
    await client.listAccounts(SUBSCRIPTION, { filter: "name eq 'a&b=c'" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$filter")).toBe("name eq 'a&b=c'");
  });
});
