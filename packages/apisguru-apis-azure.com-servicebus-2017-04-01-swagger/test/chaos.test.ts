import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { NS_PARAMS, deferred, harness, json, pendingFetch, text, tick } from "./chaos-helpers";

const NAMESPACE = { name: "ns-one", location: "South Central US" };

describe("429 rate limiting", () => {
  test("honours Retry-After seconds and records the backoff", async () => {
    const h = harness((call) => (call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "1" }) : json(NAMESPACE)));
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 2 });
    await expect(client.namespacesGet(NS_PARAMS)).resolves.toEqual(NAMESPACE);
    expect(h.calls).toHaveLength(2);
    expect(h.sleeps).toEqual([1000]);
  });

  test("clamps absurd Retry-After values to maxDelayMs", async () => {
    const h = harness((call) => (call === 1 ? json({}, 429, { "Retry-After": "3600" }) : json(NAMESPACE)));
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 1, maxDelayMs: 750 });
    await client.namespacesGet(NS_PARAMS);
    expect(h.sleeps).toEqual([750]);
  });

  test("falls back to linear backoff without Retry-After", async () => {
    const h = harness((call) => (call < 3 ? json({}, 429) : json(NAMESPACE)));
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 2, baseDelayMs: 10 });
    await client.namespacesGet(NS_PARAMS);
    expect(h.sleeps).toEqual([10, 20]);
    expect(h.calls).toHaveLength(3);
  });

  test("surfaces ApiError with status 429 when retries are exhausted", async () => {
    const h = harness(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 1 });
    const error = await client.queuesGet({ ...NS_PARAMS, queueName: "q" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(h.calls).toHaveLength(2);
  });
});

describe("transient 5xx outages", () => {
  test("retries 502 then succeeds", async () => {
    const h = harness((call) => (call === 1 ? json({ error: "bad gateway" }, 502) : json({ name: "topic" })));
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 1 });
    await expect(client.topicsGet({ ...NS_PARAMS, topicName: "t" })).resolves.toEqual({ name: "topic" });
    expect(h.calls).toHaveLength(2);
  });

  test("retries 503 then 504 in sequence", async () => {
    const statuses = [503, 504];
    const h = harness((call) => {
      const status = statuses[call - 1];
      return status === undefined ? json({ value: [{ name: "op" }] }) : json({ error: status }, status);
    });
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [{ name: "op" }] });
    expect(h.calls).toHaveLength(3);
  });

  test("retries a network rejection then succeeds", async () => {
    const h = harness((call) => {
      if (call === 1) {
        throw new TypeError("socket hang up");
      }
      return json(NAMESPACE);
    });
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 1 });
    await expect(client.namespacesGet(NS_PARAMS)).resolves.toEqual(NAMESPACE);
    expect(h.sleeps).toHaveLength(1);
  });

  test("does not retry 500 or 400 responses", async () => {
    for (const status of [500, 400]) {
      const h = harness(() => json({ error: status }, status));
      const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 4 });
      await expect(client.namespacesGet(NS_PARAMS)).rejects.toThrow(`HTTP ${status}`);
      expect(h.calls).toHaveLength(1);
    }
  });
});

describe("AbortController timeouts", () => {
  test("aborts a hung request after timeoutMs and stops retrying", async () => {
    const client = new OrchidClient({
      fetch: pendingFetch(),
      timeoutMs: 5,
      maxRetries: 5,
      sleep: async () => undefined,
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("caller abort cancels an in-flight request without retrying", async () => {
    const controller = new AbortController();
    const h = harness(() => new Response(null, { status: 200 }));
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted by caller");
          error.name = "AbortError";
          reject(error);
        });
        setTimeout(() => controller.abort(), 1);
      });
    const client = new OrchidClient({ fetch: fetchImpl, sleep: h.sleep, maxRetries: 3 });
    await expect(client.namespacesGet(NS_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted by caller"
    );
    expect(h.sleeps).toHaveLength(0);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const h = harness(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep });
    await expect(client.namespacesGet(NS_PARAMS, { signal: controller.signal })).rejects.toThrow();
    expect(h.calls).toHaveLength(0);
  });

  test("clears the timeout timer so the process does not hang", async () => {
    const h = harness(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch: h.fetch, timeoutMs: 60_000 });
    const start = Date.now();
    await client.namespacesGet(NS_PARAMS);
    expect(Date.now() - start).toBeLessThan(1_000);
  });
});

describe("malformed payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const h = harness(() => text('{"value": [{"name": "ns"'));
    const client = new OrchidClient({ fetch: h.fetch, maxRetries: 0 });
    await expect(client.namespacesList({ subscriptionId: "s" })).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw body for malformed JSON error responses", async () => {
    const h = harness(() => text("<html>bad gateway</html>", 503));
    const client = new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("treats an empty 204 body as undefined", async () => {
    const h = harness(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch: h.fetch });
    await expect(client.namespacesDelete(NS_PARAMS)).resolves.toBeUndefined();
  });

  test("treats an empty 200 body as undefined", async () => {
    const h = harness(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch: h.fetch });
    await expect(client.disasterRecoveryConfigsBreakPairing({ ...NS_PARAMS, alias: "a" })).resolves.toBeUndefined();
  });

  test("passes a JSON null payload through", async () => {
    const h = harness(() => text("null", 200));
    const client = new OrchidClient({ fetch: h.fetch });
    await expect(client.namespacesGet(NS_PARAMS)).resolves.toBeNull();
  });
});

describe("single-flight OAuth refresh", () => {
  test("concurrent requests share one token refresh", async () => {
    const gate = deferred<string>();
    let refreshes = 0;
    const h = harness(() => json(NAMESPACE));
    const client = new OrchidClient({
      fetch: h.fetch,
      tokenProvider: {
        getToken: () => {
          refreshes += 1;
          return gate.promise;
        },
      },
    });
    const pending = [
      client.namespacesGet(NS_PARAMS),
      client.namespacesGet(NS_PARAMS),
      client.namespacesGet(NS_PARAMS),
      client.namespacesGet(NS_PARAMS),
    ];
    await tick();
    expect(refreshes).toBe(1);
    expect(h.calls).toHaveLength(0);
    gate.resolve("token-abc");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(h.calls).toHaveLength(4);
    for (const call of h.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-abc");
    }
    await client.namespacesGet(NS_PARAMS);
    expect(refreshes).toBe(1);
  });

  test("a failed refresh rejects every waiter and allows a later retry", async () => {
    let attempt = 0;
    const h = harness(() => json(NAMESPACE));
    const client = new OrchidClient({
      fetch: h.fetch,
      tokenProvider: {
        getToken: () => {
          attempt += 1;
          return attempt === 1 ? Promise.reject(new Error("refresh failed")) : Promise.resolve("fresh");
        },
      },
    });
    const results = await Promise.allSettled([client.namespacesGet(NS_PARAMS), client.namespacesGet(NS_PARAMS)]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempt).toBe(1);
    await expect(client.namespacesGet(NS_PARAMS)).resolves.toEqual(NAMESPACE);
    expect(attempt).toBe(2);
    expect(h.calls[0]?.headers.get("Authorization")).toBe("Bearer fresh");
  });

  test("invalidateToken forces exactly one new refresh", async () => {
    let refreshes = 0;
    const h = harness(() => json(NAMESPACE));
    const client = new OrchidClient({
      fetch: h.fetch,
      tokenProvider: {
        getToken: async () => {
          refreshes += 1;
          return `token-${refreshes}`;
        },
      },
    });
    await client.namespacesGet(NS_PARAMS);
    client.invalidateToken();
    await Promise.all([client.namespacesGet(NS_PARAMS), client.namespacesGet(NS_PARAMS)]);
    expect(refreshes).toBe(2);
    expect(h.calls[2]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a static access token never triggers a refresh", async () => {
    let refreshes = 0;
    const h = harness(() => json(NAMESPACE));
    const client = new OrchidClient({ accessToken: "static", fetch: h.fetch });
    await client.namespacesGet(NS_PARAMS);
    expect(h.calls[0]?.headers.get("Authorization")).toBe("Bearer static");
    const providerClient = new OrchidClient({
      fetch: h.fetch,
      tokenProvider: {
        getToken: async () => {
          refreshes += 1;
          return "dynamic";
        },
      },
    });
    await expect(providerClient.accessToken()).resolves.toBe("dynamic");
    expect(refreshes).toBe(1);
  });

  test("requests without any token omit the Authorization header", async () => {
    const h = harness(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch: h.fetch });
    await expect(client.accessToken()).resolves.toBeUndefined();
    await client.namespacesGet(NS_PARAMS);
    expect(h.calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("hostile inputs", () => {
  test("percent-encodes path traversal and CRLF payloads in path params", async () => {
    const h = harness(() => json({}));
    const client = new OrchidClient({ fetch: h.fetch });
    await client.queuesGet({ ...NS_PARAMS, queueName: "../../etc/passwd" });
    await client.queuesGet({ ...NS_PARAMS, queueName: "q\r\nX-Injected: 1" });
    const first = new URL(h.calls[0]?.url ?? "");
    expect(first.pathname).not.toContain("/etc/passwd");
    expect(first.pathname).toContain("..%2F..%2Fetc%2Fpasswd");
    const second = new URL(h.calls[1]?.url ?? "");
    expect(second.pathname).toContain("%0D%0A");
    expect(h.calls[1]?.headers.get("X-Injected")).toBeNull();
  });

  test("rejects CRLF in the bearer token", async () => {
    const h = harness(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch: h.fetch, accessToken: "good\r\nX-Evil: 1" });
    await expect(client.namespacesGet(NS_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("blocks cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//evil.test/steal");
    expect(url.origin).toBe("https://management.azure.com");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("unknown operation ids are rejected", async () => {
    const h = harness(() => json({}));
    const client = new OrchidClient({ fetch: h.fetch });
    await expect(
      (client as unknown as { call: (id: string, params: object) => Promise<unknown> }).call("Nope", {})
    ).rejects.toThrow("Unknown operation: Nope");
  });
});

describe("MCP chaos behaviour", () => {
  test("every tool rejects unexpected input keys", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ injected: true });
      expect(parsed.success).toBe(false);
    }
  });

  test("handler surfaces retry-exhausted 503 as an error result", async () => {
    const h = harness(() => json({ code: "503" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch: h.fetch, sleep: h.sleep, maxRetries: 0 }));
    const result = await server.callTool("namespaces_list", { subscriptionId: "s" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("handler reports Zod issues for invalid enums", async () => {
    const h = harness(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch: h.fetch }));
    const result = await server.callTool("migration_configs_get", { ...NS_PARAMS, configName: "other" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("handler serializes malformed JSON failures", async () => {
    const h = harness(() => text("{broken", 200));
    const server = createMcpServer(new OrchidClient({ fetch: h.fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
