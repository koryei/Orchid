import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityCenterClient,
  type FetchLike,
  type Pricing,
  type SecurityContact,
  type WorkspaceSetting,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface Fault {
  status: number;
  headers: Record<string, string>;
  remaining: number;
}

function abortFailure(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function waitFor(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortFailure());
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(abortFailure());
      },
      { once: true }
    );
  });
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function notFound(): Response {
  return jsonResponse({ error: { code: "NotFound", message: "Resource not found" } }, 404);
}

/**
 * Stateful in-memory Azure resource provider: GET/PUT/PATCH/DELETE mutate a
 * shared store (deletions leave a tombstone so collections shrink consistently),
 * and faults/delays can be queued for the next calls.
 */
class StatefulAzureMock {
  readonly calls: Recorded[] = [];
  readonly store = new Map<string, Record<string, unknown>>();
  readonly deleted = new Set<string>();
  private readonly faults: Fault[] = [];
  private readonly delays: number[] = [];
  readonly fetch: FetchLike;

  constructor() {
    this.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const call: Recorded = {
        url: url.toString(),
        method: (init?.method ?? "GET").toUpperCase(),
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : undefined,
      };
      this.calls.push(call);
      const signal = init?.signal ?? undefined;
      const delay = this.delays.shift() ?? 0;
      if (delay > 0) {
        await waitFor(delay, signal);
      }
      if (signal?.aborted) {
        throw abortFailure();
      }
      const fault = this.faults[0];
      if (fault) {
        fault.remaining -= 1;
        if (fault.remaining <= 0) {
          this.faults.shift();
        }
        return jsonResponse(
          { error: { code: "InjectedFault", message: `Injected ${fault.status}` } },
          fault.status,
          fault.headers
        );
      }
      return this.handle(call, url.pathname);
    };
  }

  queueFault(status: number, headers: Record<string, string> = {}, times = 1): this {
    this.faults.push({ status, headers, remaining: times });
    return this;
  }

  queueDelay(ms: number): this {
    this.delays.push(ms);
    return this;
  }

  seed(pathname: string, resource: Record<string, unknown>): this {
    this.store.set(pathname, resource);
    return this;
  }

  private handle(call: Recorded, pathname: string): Response {
    const existing = this.store.get(pathname);
    if (call.method === "DELETE") {
      if (!existing) {
        return notFound();
      }
      this.store.delete(pathname);
      this.deleted.add(pathname);
      return new Response(null, { status: 204 });
    }
    if (call.method === "PATCH") {
      if (!existing) {
        return notFound();
      }
      const patch = call.body === undefined ? {} : (JSON.parse(call.body) as Record<string, unknown>);
      const merged = { ...existing, ...patch };
      this.store.set(pathname, merged);
      return jsonResponse(merged);
    }
    if (call.method === "PUT") {
      const payload = call.body === undefined ? {} : (JSON.parse(call.body) as Record<string, unknown>);
      const created = { id: pathname, ...payload };
      this.store.set(pathname, created);
      this.deleted.delete(pathname);
      return jsonResponse(created);
    }
    if (existing) {
      return jsonResponse(existing);
    }
    if (this.deleted.has(pathname)) {
      return notFound();
    }
    if (this.collection(pathname).length > 0) {
      return jsonResponse({ value: this.collection(pathname) });
    }
    return jsonResponse({ value: [] });
  }

  private collection(pathname: string): Record<string, unknown>[] {
    const items: Record<string, unknown>[] = [];
    for (const [key, value] of this.store) {
      if (key.startsWith(`${pathname}/`)) {
        items.push(value);
      }
    }
    return items;
  }
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;

describe("chaos: rate limiting and transient outages", () => {
  test("429 with numeric Retry-After backs off then succeeds", async () => {
    const mock = new StatefulAzureMock().queueFault(429, { "Retry-After": "0.05" });
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const started = performance.now();
    const result = await client.listPricings(SUBSCRIPTION);
    const elapsed = performance.now() - started;
    expect(result).toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(30);
  });

  test("429 with HTTP-date Retry-After is parsed and honoured", async () => {
    const retryAt = new Date(Date.now() + 1_200).toUTCString();
    const mock = new StatefulAzureMock().queueFault(429, { "Retry-After": retryAt });
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const started = performance.now();
    await client.listSettings(SUBSCRIPTION);
    const elapsed = performance.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(100);
    expect(elapsed).toBeLessThan(2_000);
    expect(mock.calls).toHaveLength(2);
  });

  test("Retry-After is capped by maxRetryDelayMs", async () => {
    const mock = new StatefulAzureMock().queueFault(429, { "Retry-After": "30" });
    const client = new SecurityCenterClient({ fetch: mock.fetch, maxRetryDelayMs: 20 });
    const started = performance.now();
    await client.listWorkspaceSettings(SUBSCRIPTION);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(mock.calls).toHaveLength(2);
  });

  test("exhausted 429 retries surface ApiError with the provider body", async () => {
    const mock = new StatefulAzureMock().queueFault(429, { "Retry-After": "0" }, 5);
    const client = new SecurityCenterClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listSecurityContacts(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "InjectedFault", message: "Injected 429" } });
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("502 transient outage is retried and then succeeds", async () => {
    const mock = new StatefulAzureMock().queueFault(502);
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1 });
    await expect(client.listPricings(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("503 twice then success within maxRetries", async () => {
    const mock = new StatefulAzureMock().queueFault(503, {}, 2);
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAutoProvisioningSettings(SUBSCRIPTION);
    expect(result).toEqual({ value: [] });
    expect(mock.calls).toHaveLength(3);
  });

  test("504 persisting past maxRetries surfaces ApiError", async () => {
    const mock = new StatefulAzureMock().queueFault(504, {}, 4);
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPricings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("non-retryable 403 fails immediately without extra calls", async () => {
    const mock = new StatefulAzureMock().queueFault(403, {}, 3);
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.listSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("network failure is retried and then succeeds", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse({ value: [] });
    };
    const client = new SecurityCenterClient({ fetch: flaky, baseDelayMs: 1 });
    await expect(client.listSettings(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("network failure exhausting retries rethrows the transport error", async () => {
    const failing: FetchLike = async () => {
      throw new TypeError("socket hang up");
    };
    const client = new SecurityCenterClient({ fetch: failing, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof TypeError).toBe(true);
    expect(error instanceof ApiError).toBe(false);
  });
});

describe("chaos: aborts, timeouts and malformed payloads", () => {
  test("per-attempt timeout raises TimeoutError when retries are disabled", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(abortFailure()), { once: true });
      });
    const client = new SecurityCenterClient({ fetch: hanging, timeoutMs: 15, maxRetries: 0 });
    const error = await client.listSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("TimeoutError");
      expect(error.message).toContain("timed out after 15ms");
    }
  });

  test("a timed out attempt is retried and can then succeed", async () => {
    let attempts = 0;
    const slowFirst: FetchLike = async (_input, init) => {
      attempts += 1;
      if (attempts === 1) {
        await new Promise<void>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(abortFailure()), { once: true });
        });
      }
      return jsonResponse({ value: [{ name: "default" }] });
    };
    const client = new SecurityCenterClient({
      fetch: slowFirst,
      timeoutMs: 15,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(client.listPricings(SUBSCRIPTION)).resolves.toEqual({ value: [{ name: "default" }] });
    expect(attempts).toBe(2);
  });

  test("caller AbortSignal cancels the request", async () => {
    const mock = new StatefulAzureMock().queueDelay(500);
    const client = new SecurityCenterClient({ fetch: mock.fetch, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listSettings(SUBSCRIPTION, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("abort during exponential backoff stops retrying promptly", async () => {
    const mock = new StatefulAzureMock().queueFault(503, {}, 5);
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 5_000, maxRetries: 3 });
    const controller = new AbortController();
    const started = performance.now();
    const pending = client.listSettings(SUBSCRIPTION, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(performance.now() - started).toBeLessThan(2_000);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("an already aborted signal short-circuits before any fetch", async () => {
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({ fetch: mock.fetch });
    const controller = new AbortController();
    controller.abort();
    const error = await client.listSettings(SUBSCRIPTION, { signal: controller.signal }).catch(
      (err: unknown) => err
    );
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(mock.calls).toHaveLength(0);
  });

  test("malformed JSON on a 2xx response raises ApiError with the raw body", async () => {
    const truncated: FetchLike = async () => new Response('{"value":[', { status: 200 });
    const client = new SecurityCenterClient({ fetch: truncated, maxRetries: 0 });
    const error = await client.listSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe('{"value":[');
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const broken: FetchLike = async () =>
      new Response("<html>bad gateway</html>", { status: 500, headers: { "Content-Type": "text/html" } });
    const client = new SecurityCenterClient({ fetch: broken, maxRetries: 0 });
    const error = await client.listSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 delete response resolves to undefined", async () => {
    const mock = new StatefulAzureMock();
    mock.seed(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/securityContacts/default1`, {
      name: "default1",
    });
    const client = new SecurityCenterClient({ fetch: mock.fetch });
    await expect(client.deleteSecurityContact(SUBSCRIPTION, "default1")).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("empty 200 body yields undefined data", async () => {
    const empty: FetchLike = async () => new Response("", { status: 200 });
    const client = new SecurityCenterClient({ fetch: empty });
    await expect(client.listSettings(SUBSCRIPTION)).resolves.toBeUndefined();
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share a single in-flight token refresh", async () => {
    let refreshes = 0;
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await waitFor(10);
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listSettings(SUBSCRIPTION),
      client.listPricings(SUBSCRIPTION),
      client.listWorkspaceSettings(SUBSCRIPTION),
      client.listAutoProvisioningSettings(SUBSCRIPTION),
      client.listSecurityContacts(SUBSCRIPTION),
    ]);
    expect(refreshes).toBe(1);
    const authHeaders = new Set(mock.calls.map((call) => call.headers.get("Authorization")));
    expect([...authHeaders]).toEqual(["Bearer token-1"]);
  });

  test("the refreshed token is cached for later sequential calls", async () => {
    let refreshes = 0;
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      tokenProvider: () => {
        refreshes += 1;
        return Promise.resolve(`token-${refreshes}`);
      },
    });
    await client.listSettings(SUBSCRIPTION);
    await client.listPricings(SUBSCRIPTION);
    await client.listSecurityContacts(SUBSCRIPTION);
    expect(refreshes).toBe(1);
  });

  test("invalidateToken forces exactly one new refresh", async () => {
    let refreshes = 0;
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      tokenProvider: () => {
        refreshes += 1;
        return Promise.resolve(`token-${refreshes}`);
      },
    });
    await client.listSettings(SUBSCRIPTION);
    client.invalidateToken();
    await Promise.all([client.listPricings(SUBSCRIPTION), client.listSettings(SUBSCRIPTION)]);
    expect(refreshes).toBe(2);
    expect(mock.calls[2]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failed refresh is not cached and the next call retries it", async () => {
    let refreshes = 0;
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      maxRetries: 0,
      tokenProvider: () => {
        refreshes += 1;
        if (refreshes === 1) {
          return Promise.reject(new Error("refresh failed"));
        }
        return Promise.resolve("recovered-token");
      },
    });
    const error = await client.listSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("refresh failed");
    }
    expect(mock.calls).toHaveLength(0);
    await client.listSettings(SUBSCRIPTION);
    expect(refreshes).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
  });

  test("CRLF in a supplied token is rejected instead of injected", async () => {
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      token: "abc\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(client.listSettings(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls).toHaveLength(0);
  });

  test("CRLF in an extra header value is rejected", async () => {
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      headers: { "x-custom": "value\nSet-Cookie: pwned=1" },
      maxRetries: 0,
    });
    await expect(client.listSettings(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("chaos: stateful resource lifecycle", () => {
  test("workspace setting PUT then GET then PATCH then DELETE round-trips", async () => {
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({ fetch: mock.fetch });
    const setting: WorkspaceSetting = {
      name: "default",
      properties: { workspaceId: "/workspaces/ws1", scope: SCOPE },
    };
    await client.createWorkspaceSetting(SUBSCRIPTION, "default", setting);
    const fetched = await client.getWorkspaceSetting(SUBSCRIPTION, "default");
    expect(fetched.properties?.workspaceId).toBe("/workspaces/ws1");
    const patched = await client.updateWorkspaceSetting(SUBSCRIPTION, "default", {
      name: "default",
      properties: { workspaceId: "/workspaces/ws2", scope: SCOPE },
    });
    expect(patched.properties?.workspaceId).toBe("/workspaces/ws2");
    await client.deleteWorkspaceSetting(SUBSCRIPTION, "default");
    const error = await client.getWorkspaceSetting(SUBSCRIPTION, "default").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("pricing catalogue stays consistent across retried updates", async () => {
    const mock = new StatefulAzureMock();
    mock.queueFault(503, { "Retry-After": "0" });
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const pricing: Pricing = { name: "default", properties: { pricingTier: "Standard" } };
    const saved = await client.updateSubscriptionPricing(SUBSCRIPTION, "default", pricing);
    expect(saved.properties?.pricingTier).toBe("Standard");
    const readBack = await client.getSubscriptionPricing(SUBSCRIPTION, "default");
    expect(readBack.properties?.pricingTier).toBe("Standard");
    expect(mock.calls.map((call) => call.method)).toEqual(["PUT", "PUT", "GET"]);
  });

  test("security contact create then get reflects the stored resource", async () => {
    const mock = new StatefulAzureMock();
    const client = new SecurityCenterClient({ fetch: mock.fetch });
    const contact: SecurityContact = {
      name: "default1",
      properties: { email: "john@contoso.com", alertNotifications: "On", alertsToAdmins: "Off" },
    };
    await client.createSecurityContact(SUBSCRIPTION, "default1", contact);
    const stored = await client.getSecurityContact(SUBSCRIPTION, "default1");
    expect(stored.properties?.email).toBe("john@contoso.com");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(contact);
  });
});

describe("chaos: MCP tool surface under failure", () => {
  test("every MCP tool rejects unknown keys and missing required fields", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(null).success).toBe(false);
    }
  });

  test("enum constrained MCP inputs reject out-of-range values", () => {
    const getSetting = MCP_TOOLS.find((tool) => tool.name === "settings_get");
    const getPolicy = MCP_TOOLS.find((tool) => tool.name === "information_protection_policies_get");
    if (!getSetting || !getPolicy) {
      throw new Error("expected MCP tools missing");
    }
    expect(
      getSetting.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, settingName: "MCAS" }).success
    ).toBe(true);
    expect(
      getSetting.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, settingName: "BOGUS" }).success
    ).toBe(false);
    expect(
      getPolicy.inputSchema.safeParse({ scope: SCOPE, informationProtectionPolicyName: "custom" }).success
    ).toBe(true);
    expect(
      getPolicy.inputSchema.safeParse({ scope: SCOPE, informationProtectionPolicyName: "other" }).success
    ).toBe(false);
  });

  test("MCP handler reports an exhausted 429 as a prefixed tool error", async () => {
    const mock = new StatefulAzureMock().queueFault(429, { "Retry-After": "0" }, 4);
    const tools = createMcpTools(
      new SecurityCenterClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 })
    );
    const tool = tools.find((entry) => entry.name === "pricings_list");
    if (!tool) {
      throw new Error("pricings_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP handler surfaces transport failures without throwing", async () => {
    const failing: FetchLike = async () => {
      throw new TypeError("connection reset");
    };
    const server = createMcpServer(new SecurityCenterClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("settings_list", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("connection reset");
  });

  test("MCP delete tool returns null payload on an empty 204", async () => {
    const mock = new StatefulAzureMock();
    mock.seed(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/workspaceSettings/default`, {
      name: "default",
    });
    const server = createMcpServer(new SecurityCenterClient({ fetch: mock.fetch }));
    const result = await server.callTool("workspace_settings_delete", {
      subscriptionId: SUBSCRIPTION,
      workspaceSettingName: "default",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("MCP tool catalogue stays 1:1 with the SDK endpoint manifest", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
  });
});
