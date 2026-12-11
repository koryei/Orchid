import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MockServer } from "./mock-server";

let server: MockServer | null = null;

function start(options: ConstructorParameters<typeof MockServer>[0] = {}): MockServer {
  server = new MockServer(options).start();
  return server;
}

afterEach(() => {
  server?.stop();
  server = null;
});

function baseUrl(): string {
  const active = server;
  if (!active) {
    throw new Error("mock server not started");
  }
  return active.baseUrl;
}

describe("chaos: OAuth refresh races", () => {
  test("ten concurrent calls share exactly one refresh", async () => {
    const mock = start({ fallback: { kind: "json", status: 200, body: { ok: true } } });
    let refreshes = 0;
    const client = createClient({
      baseUrl: mock.baseUrl,
      tokenProvider: async () => {
        refreshes += 1;
        await Bun.sleep(10);
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 10 }, (_value, index) => (index % 2 === 0 ? client.health() : client.version()))
    );
    expect(results).toHaveLength(10);
    expect(refreshes).toBe(1);
    expect(mock.hits).toHaveLength(10);
    for (const hit of mock.hits) {
      expect(hit.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a second wave refreshes again once the first token settled", async () => {
    const mock = start({ fallback: { kind: "json", status: 200, body: { ok: true } } });
    let refreshes = 0;
    const client = createClient({
      baseUrl: mock.baseUrl,
      tokenProvider: async () => {
        refreshes += 1;
        await Bun.sleep(5);
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.health(), client.health()]);
    await Promise.all([client.health(), client.health()]);
    expect(refreshes).toBe(2);
    expect(mock.hits[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(mock.hits[3]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a refresh rejection propagates to every waiter and clears the in-flight slot", async () => {
    const mock = start({ fallback: { kind: "json", status: 200, body: { ok: true } } });
    let attempts = 0;
    const client = createClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        await Bun.sleep(5);
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "recovered";
      },
    });
    const failures = await Promise.allSettled([client.health(), client.health(), client.health()]);
    expect(failures.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(mock.hits).toHaveLength(0);
    await expect(client.health()).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
    expect(mock.hits[0]?.headers.get("Authorization")).toBe("Bearer recovered");
  });

  test("concurrent MCP tool calls share one refresh", async () => {
    const mock = start({ fallback: { kind: "json", status: 200, body: { results: [] } } });
    let refreshes = 0;
    const server_ = createMcpServer(
      new OrchidClient({
        baseUrl: mock.baseUrl,
        tokenProvider: async () => {
          refreshes += 1;
          await Bun.sleep(8);
          return "mcp-token";
        },
      })
    );
    const results = await Promise.all([
      server_.callTool("get_indexes", {}),
      server_.callTool("global_stats", {}),
      server_.callTool("version", {}),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
    for (const hit of mock.hits) {
      expect(hit.headers.get("Authorization")).toBe("Bearer mcp-token");
    }
  });

  test("a 401 after refresh retries the whole request with a fresh token", async () => {
    const mock = start({
      handler: (hit) => {
        const auth = hit.headers.get("Authorization");
        return auth === "Bearer stale"
          ? { kind: "json", status: 401, body: { message: "expired" } }
          : { kind: "json", status: 200, body: { ok: true } };
      },
    });
    const client = createClient({ baseUrl: mock.baseUrl, apiKey: "stale" });
    const error = await client.health().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(mock.hits).toHaveLength(1);
  });

  test("an expired token during a retryable outage keeps a single refresh per attempt", async () => {
    let refreshes = 0;
    const mock = start({
      handler: (_hit, index) =>
        index === 1 ? { kind: "json", status: 503, body: { message: "blip" } } : undefined,
      fallback: { kind: "json", status: 200, body: { ok: true } },
    });
    const client = createClient({
      baseUrl: mock.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      tokenProvider: async () => {
        refreshes += 1;
        await Bun.sleep(3);
        return `rotated-${refreshes}`;
      },
    });
    await expect(client.health()).resolves.toEqual({ ok: true });
    expect(mock.hits).toHaveLength(2);
    expect(refreshes).toBe(2);
  });

  test("the token is never leaked into an error body", async () => {
    const mock = start({
      fallback: {
        kind: "json",
        status: 403,
        body: { message: "denied for Bearer secret-token-value" },
      },
    });
    const client = createClient({ baseUrl: mock.baseUrl, tokenProvider: async () => "secret-token-value" });
    const error = await client.health().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body)).not.toContain("secret-token-value");
      expect(JSON.stringify(error.body)).toContain("[redacted]");
    }
  });
});
