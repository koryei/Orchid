import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, TokenManager } from "../src/client";
import { createMcpTools } from "../src/mcp";

const JWT = "header.payload.signature";
const VIN = "1HGCM82633A004352";

interface MockCall {
  readonly method: string;
  readonly url: URL;
  readonly signal: AbortSignal | null;
}

type Behavior = (call: MockCall, index: number) => Response | Promise<Response>;

interface MockServer {
  readonly calls: MockCall[];
  restore(): void;
}

/** Stateful mock HTTP server: each behaviour is consumed in order, the last one repeats. */
function statefulServer(behaviors: Behavior[]): MockServer {
  const calls: MockCall[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const call: MockCall = {
      method: request.method,
      url: new URL(request.url),
      signal: init?.signal ?? null,
    };
    calls.push(call);
    const behavior = behaviors[Math.min(calls.length - 1, behaviors.length - 1)] ?? (() => json({ ok: true }));
    return behavior(call, calls.length - 1);
  }) as typeof globalThis.fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function empty(status = 204): Response {
  return new Response(null, { status });
}

function hang(call: MockCall): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (!call.signal) {
      return;
    }
    call.signal.addEventListener(
      "abort",
      () => reject(new DOMException("The operation was aborted.", "AbortError")),
      { once: true }
    );
  });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

function makeClient(overrides: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({ baseUrl: "https://chaos.test", baseDelayMs: 1, maxRetries: 2, ...overrides });
}

let server: MockServer | null = null;

afterEach(() => {
  server?.restore();
  server = null;
});

describe("chaos: rate limits and transient outages", () => {
  test("429 honours Retry-After seconds with exponential backoff", async () => {
    server = statefulServer([
      () => json({ msg: "slow down" }, 429, { "Retry-After": "0.06" }),
      () => json({ data: ["Ford"] }),
    ]);
    const started = Date.now();
    const result = await makeClient({ maxDelayMs: 500 }).getBrands({ jwt: JWT });
    const elapsed = Date.now() - started;

    expect(result.data).toEqual(["Ford"]);
    expect(server.calls.length).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(50);
  });

  test("429 caps Retry-After at maxDelayMs", async () => {
    server = statefulServer([() => json({ msg: "slow down" }, 429, { "Retry-After": "120" }), () => json({ data: [] })]);
    const started = Date.now();
    await makeClient({ maxDelayMs: 10 }).getRegions({ jwt: JWT });
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(2_000);
    expect(elapsed).toBeGreaterThanOrEqual(5);
  });

  test("429 exhausted retries throws ApiError with status 429", async () => {
    server = statefulServer([() => json({ msg: "slow down" }, 429, { "Retry-After": "0" })]);
    const error = await capture(makeClient().getBrands({ jwt: JWT }));

    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(429);
    expect(server.calls.length).toBe(3);
  });

  test("429 with Retry-After HTTP-date falls back to the base delay", async () => {
    server = statefulServer([
      () => json({ msg: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
      () => json({ data: [] }),
    ]);
    const result = await makeClient().getRegions({ jwt: JWT });

    expect(result.data).toEqual([]);
    expect(server.calls.length).toBe(2);
  });

  test("502 transient outage is retried", async () => {
    server = statefulServer([() => text("bad gateway", 502), () => json({ data: ["Ford"] })]);
    const result = await makeClient().getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford"]);
    expect(server.calls.length).toBe(2);
  });

  test("503 twice then success with maxRetries 2", async () => {
    server = statefulServer([
      () => text("unavailable", 503),
      () => text("unavailable", 503),
      () => json({ data: ["Ford"] }),
    ]);
    const result = await makeClient().getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford"]);
    expect(server.calls.length).toBe(3);
  });

  test("504 exhausted retries throws ApiError with status 504", async () => {
    server = statefulServer([() => text("gateway timeout", 504)]);
    const error = await capture(makeClient().getRegions({ jwt: JWT }));

    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(504);
  });

  test("mixed 502/503/504 sequence recovers on the fourth attempt", async () => {
    server = statefulServer([
      () => text("bad gateway", 502),
      () => text("unavailable", 503),
      () => text("gateway timeout", 504),
      () => json({ data: ["Ford"] }),
    ]);
    const result = await makeClient({ maxRetries: 3 }).getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford"]);
    expect(server.calls.length).toBe(4);
  });

  test("non retryable 500 is not retried", async () => {
    server = statefulServer([() => json({ msg: "boom" }, 500)]);
    const error = await capture(makeClient().getBrands({ jwt: JWT }));

    expect((error as ApiError).status).toBe(500);
    expect(server.calls.length).toBe(1);
  });

  test("401 is not retried", async () => {
    server = statefulServer([() => json({ msg: "bad token" }, 401)]);
    const error = await capture(makeClient().getRegions({ jwt: JWT }));

    expect((error as ApiError).status).toBe(401);
    expect(server.calls.length).toBe(1);
  });

  test("retry budget resets for every call", async () => {
    server = statefulServer([
      () => json({ msg: "slow down" }, 429, { "Retry-After": "0" }),
      () => json({ data: ["first"] }),
      () => json({ msg: "slow down" }, 429, { "Retry-After": "0" }),
      () => json({ data: ["second"] }),
    ]);
    const client = makeClient();
    const first = await client.getBrands({ jwt: JWT });
    const second = await client.getBrands({ jwt: JWT });

    expect(first.data).toEqual(["first"]);
    expect(second.data).toEqual(["second"]);
    expect(server.calls.length).toBe(4);
  });

  test("network failures are retried before succeeding", async () => {
    server = statefulServer([
      () => {
        throw new Error("connection reset");
      },
      () => json({ data: ["Ford"] }),
    ]);
    const result = await makeClient().getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford"]);
    expect(server.calls.length).toBe(2);
  });

  test("exhausted network failures rethrow the transport error", async () => {
    server = statefulServer([
      () => {
        throw new Error("connection reset");
      },
    ]);
    const error = await capture(makeClient().getBrands({ jwt: JWT }));

    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("connection reset");
    expect(server.calls.length).toBe(3);
  });
});

describe("chaos: payload edge cases", () => {
  test("malformed JSON on a 200 response throws ApiError with the raw body", async () => {
    server = statefulServer([() => text('{"data": [', 200)]);
    const error = await capture(makeClient().getRegions({ jwt: JWT }));

    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(200);
    expect((error as ApiError).message).toContain("Malformed JSON");
    expect((error as ApiError).body).toBe('{"data": [');
  });

  test("malformed JSON on a retryable status keeps the text body after retries", async () => {
    server = statefulServer([() => text("<html>bad gateway</html>", 502)]);
    const error = await capture(makeClient().getRegions({ jwt: JWT }));

    expect((error as ApiError).status).toBe(502);
    expect((error as ApiError).body).toBe("<html>bad gateway</html>");
    expect(server.calls.length).toBe(3);
  });

  test("empty 204 response resolves undefined", async () => {
    server = statefulServer([() => empty(204)]);
    const result = await makeClient().revokeSubUserKey({
      apiID: "id-1",
      apiKey: "key-1",
      subUserKeyUUID: "uuid-1",
    });

    expect(result).toBeUndefined();
    expect(server.calls[0]?.method).toBe("PUT");
  });

  test("empty 200 response resolves undefined", async () => {
    server = statefulServer([() => empty(200)]);
    const result = await makeClient().getRegions({ jwt: JWT });

    expect(result).toBeUndefined();
  });

  test("JSON null payload is preserved", async () => {
    server = statefulServer([() => text("null", 200)]);
    const result = await makeClient().getRegions({ jwt: JWT });

    expect(result).toBeNull();
  });
});

describe("chaos: aborts and timeouts", () => {
  test("timeout aborts a hanging request and reports an abort ApiError", async () => {
    server = statefulServer([hang]);
    const started = Date.now();
    const error = await capture(makeClient({ timeoutMs: 10, maxRetries: 2 }).getRegions({ jwt: JWT }));
    const elapsed = Date.now() - started;

    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(0);
    expect((error as Error).message).toContain("aborted");
    expect(server.calls.length).toBe(1);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("external AbortSignal cancels an in-flight request", async () => {
    server = statefulServer([hang]);
    const controller = new AbortController();
    const pending = makeClient({ timeoutMs: 5_000 }).getRegions({ jwt: JWT }, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    const error = await capture(pending);

    expect((error as ApiError).status).toBe(0);
    expect((error as Error).message).toContain("aborted");
  });

  test("a fast response is not aborted by the timeout", async () => {
    server = statefulServer([() => json({ data: ["Ford"] })]);
    const result = await makeClient({ timeoutMs: 1_000 }).getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford"]);
  });

  test("concurrent requests keep independent abort controllers", async () => {
    server = statefulServer([
      (call) => hang(call),
      () => json({ data: ["Ford"] }),
    ]);
    const client = makeClient({ timeoutMs: 10, maxRetries: 0 });
    const results = await Promise.all([capture(client.getRegions({ jwt: JWT })), client.getBrands({ jwt: JWT })]);

    expect((results[0] as ApiError).status).toBe(0);
    expect(results[1]).toEqual({ data: ["Ford"] });
  });
});

describe("chaos: single-flight OAuth token refresh", () => {
  test("concurrent callers share exactly one refresh", async () => {
    let refreshes = 0;
    const manager = new TokenManager(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });

    const tokens = await Promise.all(Array.from({ length: 10 }, () => manager.get()));

    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
  });

  test("a cached token is reused until invalidated", async () => {
    let refreshes = 0;
    const manager = new TokenManager(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });

    await manager.get();
    await manager.get();
    expect(refreshes).toBe(1);

    manager.invalidate();
    expect(await manager.get()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh is not cached and the next call retries", async () => {
    let attempts = 0;
    const manager = new TokenManager(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("token endpoint unavailable");
      }
      return "token-ok";
    });

    const error = await capture(manager.get());
    expect((error as Error).message).toBe("token endpoint unavailable");
    expect(await manager.get()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("late joiners receive the in-flight refresh result", async () => {
    let refreshes = 0;
    const manager = new TokenManager(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "shared-token";
    });

    const first = manager.get();
    const second = manager.get();
    expect(refreshes).toBe(1);
    expect(await first).toBe("shared-token");
    expect(await second).toBe("shared-token");
  });

  test("a seeded token with a live TTL avoids the refresh entirely", async () => {
    let refreshes = 0;
    const manager = new TokenManager(
      async () => {
        refreshes += 1;
        return "fresh";
      },
      { token: "seeded", ttlMs: 60_000 }
    );

    expect(manager.current()).toBe("seeded");
    expect(await manager.get()).toBe("seeded");
    expect(refreshes).toBe(0);
  });
});

describe("chaos: MCP tool dispatch", () => {
  test("MCP tool reports an exhausted 429 as an error result", async () => {
    server = statefulServer([() => json({ msg: "slow down" }, 429, { "Retry-After": "0" })]);
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "get_brands");
    const result = await tool?.handler({ jwt: JWT });

    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("429");
  });

  test("MCP tool succeeds after a transient 503", async () => {
    server = statefulServer([() => text("unavailable", 503), () => json({ data: ["Ford"] })]);
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "get_brands");
    const result = await tool?.handler({ jwt: JWT });

    expect(result?.isError).toBeUndefined();
    expect(JSON.parse(result?.content[0]?.text ?? "null")).toEqual({ data: ["Ford"] });
    expect(server.calls.length).toBe(2);
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    server = statefulServer([() => text("{oops", 200)]);
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "get_regions");
    const result = await tool?.handler({ jwt: JWT });

    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("Malformed JSON");
  });

  test("MCP tool serializes an empty 204 payload as null", async () => {
    server = statefulServer([() => empty(204)]);
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "revoke_sub_user_key");
    const result = await tool?.handler({ apiID: "id-1", apiKey: "key-1", subUserKeyUUID: "uuid-1" });

    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toBe("null");
  });

  test("MCP tool reports transport failures as an error result", async () => {
    server = statefulServer([
      () => {
        throw new Error("socket hang up");
      },
    ]);
    const tool = createMcpTools(makeClient({ maxRetries: 0 })).find((entry) => entry.name === "vin_decode");
    const result = await tool?.handler({ jwt: JWT, vin: VIN });

    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("socket hang up");
  });

  test("MCP tool keeps query parameters stateful across retries", async () => {
    server = statefulServer([() => text("unavailable", 503), () => json({ data: [{ modelName: "F-150" }] })]);
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "get_models");
    const result = await tool?.handler({ jwt: JWT, brandName: "Ford" });

    expect(result?.isError).toBeUndefined();
    for (const call of server.calls) {
      expect(call.url.pathname).toBe("/getModels");
      expect(call.url.searchParams.get("brandName")).toBe("Ford");
      expect(call.url.searchParams.get("jwt")).toBe(JWT);
    }
  });
});
