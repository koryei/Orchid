import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { TokenResolver } from "../src/security";

interface Reply {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  delayMs?: number;
}

interface MockServer {
  baseUrl: string;
  calls: () => number;
  stop: () => void;
}

const servers: MockServer[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) {
    server.stop();
  }
});

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function mockServer(script: (call: number) => Reply): MockServer {
  let count = 0;
  const bunServer = Bun.serve({
    port: 0,
    fetch: async (request) => {
      try {
        await request.text();
        count += 1;
        const reply = script(count);
        if (reply.delayMs !== undefined && reply.delayMs > 0) {
          await sleep(reply.delayMs);
        }
        return new Response(reply.body ?? null, {
          status: reply.status ?? 200,
          headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
        });
      } catch {
        return new Response(null, { status: 499 });
      }
    },
  });
  const port = bunServer.port;
  if (port === undefined) {
    throw new Error("mock server did not bind a port");
  }
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${port}`,
    calls: () => count,
    stop: () => {
      bunServer.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

const PROFILE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", profileName: "p1" };

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging response once the per-attempt timeout elapses", async () => {
    const server = mockServer(() => ({ delayMs: 300, body: JSON.stringify({ value: [] }) }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 20, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.calls()).toBe(1);
  });

  test("retries a timed-out attempt when retries remain", async () => {
    const server = mockServer(() => ({ delayMs: 120, body: "{}" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 20, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.calls()).toBe(3);
  });

  test("a caller abort stops retrying immediately", async () => {
    const server = mockServer(() => ({ delayMs: 200, body: "{}" }));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 5000, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.listOperations({}, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.calls()).toBe(1);
  });
});

describe("chaos: malformed and hostile payloads", () => {
  test("rejects malformed JSON on a 200 without retrying", async () => {
    const server = mockServer(() => ({ body: "{not-json" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON");
      expect(error.body).toBe("{not-json");
    }
    expect(server.calls()).toBe(1);
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const server = mockServer(() => ({ status: 400, body: "<html>bad</html>" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad</html>");
    }
  });

  test("MCP tool reports a malformed payload as an error result", async () => {
    const server = mockServer(() => ({ body: "{not-json" }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
    const result = await mcp.callTool("list_operations", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });
});

describe("chaos: empty bodies", () => {
  test("a 204 delete resolves to undefined", async () => {
    const server = mockServer(() => ({ status: 204 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await expect(client.profilesDelete(PROFILE_PARAMS)).resolves.toBeUndefined();
    expect(server.calls()).toBe(1);
  });

  test("an empty 202 start resolves to undefined", async () => {
    const server = mockServer(() => ({ status: 202 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    const params = { ...PROFILE_PARAMS, endpointName: "e1" };
    await expect(client.endpointsStart(params)).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = mockServer(() => ({ status: 200 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await expect(client.listOperations()).resolves.toBeUndefined();
  });

  test("MCP serializes an empty 204 result as null", async () => {
    const server = mockServer(() => ({ status: 204 }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("endpoints_purge_content", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "p1",
      endpointName: "e1",
      body: { contentPaths: ["/a.png"] },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("a failed refresh rejects every waiter and does not poison the resolver", async () => {
    let refreshes = 0;
    const resolver = new TokenResolver(undefined, async () => {
      refreshes += 1;
      if (refreshes === 1) {
        throw new Error("refresh failed");
      }
      return "token-2";
    });
    const first = resolver.resolve();
    const second = resolver.resolve();
    expect(refreshes).toBe(1);
    await expect(first).rejects.toThrow("refresh failed");
    await expect(second).rejects.toThrow("refresh failed");
    await expect(resolver.resolve()).resolves.toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("a synchronously throwing provider yields a rejected promise", async () => {
    const resolver = new TokenResolver(undefined, () => {
      throw new Error("sync failure");
    });
    let pending: Promise<string | undefined> | undefined;
    expect(() => {
      pending = resolver.resolve();
    }).not.toThrow();
    await expect(pending ?? Promise.resolve(undefined)).rejects.toThrow("sync failure");
  });

  test("one refresh serves every concurrent SDK request", async () => {
    const server = mockServer(() => ({ body: JSON.stringify({ value: [] }) }));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      tokenProvider: async () => {
        refreshes += 1;
        await sleep(5);
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.listOperations(), client.listOperations(), client.listOperations()]);
    expect(refreshes).toBe(1);
    expect(server.calls()).toBe(3);
  });

  test("a 429 retry reuses the token resolved for the request", async () => {
    const server = mockServer((call) =>
      call === 1
        ? { status: 429, body: "{}", headers: { "Retry-After": "0" } }
        : { body: JSON.stringify({ value: [] }) }
    );
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      tokenProvider: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listOperations();
    expect(server.calls()).toBe(2);
    expect(refreshes).toBe(1);
  });

  test("a rejected provider is retried on the next request", async () => {
    let attempts = 0;
    const resolver = new TokenResolver(undefined, () => {
      attempts += 1;
      return attempts === 1 ? Promise.reject(new Error("expired")) : Promise.resolve("fresh");
    });
    await expect(resolver.resolve()).rejects.toThrow("expired");
    await expect(resolver.resolve()).resolves.toBe("fresh");
    expect(attempts).toBe(2);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("an MCP tool retries a transient 503 and returns the payload", async () => {
    const payload = { value: [{ name: "Microsoft.Cdn/operations/read" }] };
    const server = mockServer((call) =>
      call === 1 ? { status: 503, body: "{}" } : { body: JSON.stringify(payload) }
    );
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 }));
    const result = await mcp.callTool("list_operations", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(server.calls()).toBe(2);
  });

  test("an exhausted 429 becomes a 429-prefixed error result", async () => {
    const server = mockServer(() => ({ status: 429, body: JSON.stringify({ code: "TooManyRequests" }) }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 }));
    const result = await mcp.callTool("list_operations", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("concurrent MCP calls share a single token refresh", async () => {
    const server = mockServer(() => ({ body: JSON.stringify({ value: [] }) }));
    let refreshes = 0;
    const mcp = createMcpServer(
      new OrchidClient({
        baseUrl: server.baseUrl,
        tokenProvider: async () => {
          refreshes += 1;
          await sleep(5);
          return `token-${refreshes}`;
        },
      })
    );
    const results = await Promise.all([
      mcp.callTool("list_operations", {}),
      mcp.callTool("profiles_list", { subscriptionId: "sub" }),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
    expect(server.calls()).toBe(2);
  });
});
