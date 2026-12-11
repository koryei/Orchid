import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const ENTERPRISE = "enterprises/LC0123456";

describe("chaos: rate limits and transient outages", () => {
  test("429 honours Retry-After before retrying", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "1" }) : json({ devices: [] })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.devicesList(ENTERPRISE)).resolves.toEqual({ devices: [] });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(calls).toHaveLength(2);
  });

  test("429 without Retry-After uses linear backoff and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ error: { message: "quota" } }, 429) : json({ policies: [] })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.policiesList(ENTERPRISE)).resolves.toEqual({ policies: [] });
    expect(calls).toHaveLength(3);
  });

  test("429 surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "quota" } }, 429));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.devicesList(ENTERPRISE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(calls).toHaveLength(2);
  });

  test("502 transient outage is retried", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "bad gateway" } }, 502) : json({ enrollmentTokens: [] })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.enrollmentTokensList(ENTERPRISE)).resolves.toEqual({ enrollmentTokens: [] });
    expect(calls).toHaveLength(2);
  });

  test("503 twice then success with two retries", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ error: { message: "unavailable" } }, 503) : json({ migrationTokens: [] })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.migrationTokensList(ENTERPRISE)).resolves.toEqual({ migrationTokens: [] });
    expect(calls).toHaveLength(3);
  });

  test("504 gateway timeout is retried", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "timeout" } }, 504) : json({ webApps: [] })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.webAppsList(ENTERPRISE)).resolves.toEqual({ webApps: [] });
    expect(calls).toHaveLength(2);
  });

  test("network failures are retried before succeeding", async () => {
    let networkAttempts = 0;
    const fetchImpl: FetchLike = async (_input, _init) => {
      networkAttempts += 1;
      if (networkAttempts === 1) {
        throw new TypeError("fetch failed");
      }
      return json({ devices: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.devicesList(ENTERPRISE)).resolves.toEqual({ devices: [] });
    expect(networkAttempts).toBe(2);
  });

  test("network failures surface after retries are exhausted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("fetch failed");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.devicesList(ENTERPRISE)).rejects.toThrow("fetch failed");
  });

  test("non-retryable 401 is not retried", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.webAppsList(ENTERPRISE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("request payload is reused verbatim across retries", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "unavailable" } }, 503) : json({ name: `${ENTERPRISE}/webApps/x` })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await client.webAppsCreate(ENTERPRISE, { title: "Portal", startUrl: "https://portal.example" });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body).toBe(calls[1]?.body ?? "");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ title: "Portal", startUrl: "https://portal.example" });
  });
});

describe("chaos: timeouts and empty bodies", () => {
  test("AbortController timeout aborts a hung request", async () => {
    let seenSignal: AbortSignal | undefined;
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        seenSignal = init?.signal ?? undefined;
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")), { once: true });
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.devicesList(ENTERPRISE)).rejects.toThrow("timed out");
    expect(seenSignal?.aborted).toBe(true);
  });

  test("timeout is retried when retries remain", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      if (attempts > 1) {
        return Promise.resolve(json({ devices: [] }));
      }
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")), { once: true });
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.devicesList(ENTERPRISE)).resolves.toEqual({ devices: [] });
    expect(attempts).toBe(2);
  });

  test("an already aborted caller signal never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ devices: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch });
    await expect(client.devicesList(ENTERPRISE, {}, { signal: controller.signal })).rejects.toThrow(
      "Request aborted by caller"
    );
    expect(calls).toHaveLength(0);
  });

  test("caller abort during a retry stops further attempts", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 10 });
    const pending = client.devicesList(ENTERPRISE, {}, { signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 15);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    expect(calls.length).toBeLessThan(4);
  });

  test("malformed JSON in a successful response is rejected", async () => {
    const { fetch } = mockFetch(() => new Response("{broken", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.webAppsList(ENTERPRISE)).rejects.toThrow("Malformed JSON response");
  });

  test("empty 204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsCancel(`${ENTERPRISE}/devices/dev1/operations/op1`)).resolves.toBeUndefined();
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.webAppsDelete(`${ENTERPRISE}/webApps/x`)).resolves.toBeUndefined();
  });

  test("non-JSON error bodies are preserved on ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("upstream exploded", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.webAppsList(ENTERPRISE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share a single token refresh", async () => {
    let refreshes = 0;
    let openGate: () => void = () => {
      throw new Error("gate not initialised");
    };
    const gate = new Promise<void>((resolve) => {
      openGate = resolve;
    });
    const { fetch, calls } = mockFetch(() => json({ devices: [] }));
    const client = createClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        await gate;
        return "race-token";
      },
    });
    const pending = Promise.all([
      client.devicesList(ENTERPRISE),
      client.devicesList(ENTERPRISE),
      client.devicesList(ENTERPRISE),
      client.devicesList(ENTERPRISE),
      client.devicesList(ENTERPRISE),
    ]);
    openGate();
    await pending;
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer race-token")).toBe(true);
  });

  test("a rejected refresh is shared by all waiters and a later call recovers", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ policies: [] }));
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          await new Promise((resolve) => setTimeout(resolve, 2));
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    });
    const results = await Promise.allSettled([
      client.policiesList(ENTERPRISE),
      client.policiesList(ENTERPRISE),
      client.policiesList(ENTERPRISE),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(client.policiesList(ENTERPRISE)).resolves.toEqual({ policies: [] });
    expect(attempts).toBe(2);
  });

  test("refresh race combined with 429 retries still refreshes once", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429) : json({ webApps: [] })
    );
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      getAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return `token-${refreshes}`;
      },
    });
    await expect(client.webAppsList(ENTERPRISE)).resolves.toEqual({ webApps: [] });
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("empty provider tokens are rejected before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, getAccessToken: () => "" });
    await expect(client.devicesList(ENTERPRISE)).rejects.toThrow("OAuth token provider returned an empty token");
    expect(calls).toHaveLength(0);
  });

  test("static access tokens bypass the provider entirely", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ devices: [] }));
    const client = new OrchidClient({
      fetch,
      accessToken: "static-token",
      getAccessToken: () => {
        refreshes += 1;
        return "unused";
      },
    });
    await client.devicesList(ENTERPRISE);
    expect(refreshes).toBe(0);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });
});

describe("chaos: MCP under failure", () => {
  test("MCP tool surfaces exhausted 429 as an error result", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "quota" } }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("devices_list", { parent: ENTERPRISE });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool retries a 503 and returns the payload", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "unavailable" } }, 503) : json({ devices: [{ name: `${ENTERPRISE}/devices/d1` }] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("devices_list", { parent: ENTERPRISE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ devices: [{ name: `${ENTERPRISE}/devices/d1` }] });
  });

  test("MCP schema rejects unknown fields and bad enums without calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ enterprises: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "enterprises_list");
    if (!tool) {
      throw new Error("enterprises_list tool missing");
    }
    expect(tool.inputSchema.safeParse({ bogus: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ view: "FULL" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ pageSize: -1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ view: "BASIC", pageSize: 5 }).success).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("MCP tool reports timeouts as error results", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")), { once: true });
      });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool("policies_list", { parent: ENTERPRISE });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("MCP tool handles empty 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_cancel", {
      name: `${ENTERPRISE}/devices/d1/operations/op1`,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("MCP catalogue exposes one strict tool per SDK endpoint", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(tools).toHaveLength(17);
    const names = new Set(tools.map((tool) => tool.name));
    expect(names.size).toBe(17);
    for (const tool of tools) {
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });
});
