import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

const SUB = "sub-123";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(responder: (call: Recorded, index: number) => Response | Promise<Response>): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
    return responder(recorded, calls.length - 1);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

function hangingFetch(counter: { calls: number }): FetchLike {
  return (_input, init) => {
    counter.calls += 1;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        const error = new Error("The operation was aborted");
        error.name = "AbortError";
        reject(error);
      });
    });
  };
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolveFn: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

const RG_PARAMS = { resourceGroupName: "rg-1", name: "ase-1" };

describe("chaos: rate limits and transient outages", () => {
  test("retries 429 and honours a numeric Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1 });
    const result = await client.listWorkerPools(RG_PARAMS);
    expect(result.value).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("retries 429 with an HTTP-date Retry-After in the past immediately", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({}, 429, { "Retry-After": past }) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 5_000 });
    const started = Date.now();
    await client.listEnvironments();
    expect(calls.length).toBe(2);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("falls back to exponential backoff for an invalid Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({}, 429, { "Retry-After": "later" }) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1 });
    await client.listEnvironments();
    expect(calls.length).toBe(2);
  });

  test("throws ApiError 429 when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const failure = client.listEnvironments();
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 429 });
    expect(calls.length).toBe(2);
  });

  test("retries a 502 badge gateway outage then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? textResponse("bad gateway", 502) : jsonResponse({ value: [{ name: "wp" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1 });
    const result = await client.listWorkerPools(RG_PARAMS);
    expect(result.value.length).toBe(1);
    expect(calls.length).toBe(2);
  });

  test("retries 503 twice before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index < 2 ? jsonResponse({ error: { code: "ServiceUnavailable" } }, 503) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await client.listEnvironments();
    expect(calls.length).toBe(3);
  });

  test("throws ApiError 504 when a gateway timeout persists", async () => {
    const { fetch, calls } = mockFetch(() => textResponse("gateway timeout", 504));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    const failure = client.getWorkerPool({ ...RG_PARAMS, workerPoolName: "wp-1" });
    await expect(failure).rejects.toMatchObject({ status: 504 });
    expect(calls.length).toBe(3);
  });

  test("retries 500 responses", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ error: { code: "InternalServerError" } }, 500) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1 });
    await client.listEnvironments();
    expect(calls.length).toBe(2);
  });

  test("retries 408 request timeouts", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? textResponse("timeout", 408) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1 });
    await client.listEnvironments();
    expect(calls.length).toBe(2);
  });

  test("does not retry non-retryable 400 responses", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.listEnvironments()).rejects.toMatchObject({ status: 400 });
    expect(calls.length).toBe(1);
  });

  test("retries network failures then succeeds", async () => {
    let attempt = 0;
    const fetch: FetchLike = async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse({ value: [] });
    };
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1 });
    await client.listEnvironments();
    expect(attempt).toBe(2);
  });

  test("surfaces the original network error after exhausting retries", async () => {
    let attempt = 0;
    const fetch: FetchLike = async () => {
      attempt += 1;
      throw new TypeError("fetch failed");
    };
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listEnvironments()).rejects.toThrow("fetch failed");
    expect(attempt).toBe(2);
  });

  test("caps exponential backoff at maxDelayMs", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? textResponse("down", 503) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1_000, maxDelayMs: 5 });
    const started = Date.now();
    await client.listEnvironments();
    expect(calls.length).toBe(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const counter = { calls: 0 };
    const client = new OrchidClient({ fetch: hangingFetch(counter), subscriptionId: SUB, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listEnvironments()).rejects.toMatchObject({ name: "AbortError" });
    expect(counter.calls).toBe(1);
  });

  test("retries a timed-out request when retries remain", async () => {
    const counter = { calls: 0 };
    const client = new OrchidClient({ fetch: hangingFetch(counter), subscriptionId: SUB, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listEnvironments()).rejects.toMatchObject({ name: "AbortError" });
    expect(counter.calls).toBe(2);
  });

  test("forwards an external AbortSignal mid-flight", async () => {
    const counter = { calls: 0 };
    const client = new OrchidClient({ fetch: hangingFetch(counter), subscriptionId: SUB, timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listEnvironments({ signal: controller.signal });
    await new Promise((resolve) => setTimeout(resolve, 1));
    controller.abort();
    await expect(pending).rejects.toThrow("Request aborted");
    expect(counter.calls).toBe(1);
  });

  test("rejects immediately when the signal is already aborted", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const controller = new AbortController();
    controller.abort();
    await expect(client.listEnvironments({ signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(calls.length).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("throws ApiError for malformed JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => textResponse("{not-json", 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const failure = client.listEnvironments();
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for an empty 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteEnvironment(RG_PARAMS)).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 200 response", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.reboot(RG_PARAMS)).resolves.toBeUndefined();
  });

  test("keeps raw text as the body for malformed error payloads", async () => {
    const { fetch } = mockFetch(() => textResponse("upstream exploded", 400));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    try {
      await client.listEnvironments();
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(400);
      expect((error as ApiError).body).toBe("upstream exploded");
    }
  });

  test("rejects a truncated JSON stream from a 200 response", async () => {
    const { fetch } = mockFetch(() => textResponse('{"value": [', 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listEnvironments()).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("single-flights concurrent token refreshes", async () => {
    const gate = deferred<string>();
    let providerCalls = 0;
    const { fetch } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      accessToken: () => {
        providerCalls += 1;
        return gate.promise;
      },
    });
    const pending = Array.from({ length: 8 }, () => client.listEnvironments());
    gate.resolve("tok-shared");
    await Promise.all(pending);
    expect(providerCalls).toBe(1);
  });

  test("refreshes again once the in-flight refresh settles", async () => {
    let providerCalls = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      accessToken: async () => {
        providerCalls += 1;
        return `tok-${providerCalls}`;
      },
    });
    await client.listEnvironments();
    await client.listEnvironments();
    expect(providerCalls).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok-2");
  });

  test("reuses the resolved token across retry attempts", async () => {
    let providerCalls = 0;
    const { fetch } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({}, 503) : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      baseDelayMs: 1,
      accessToken: async () => {
        providerCalls += 1;
        return "tok-stable";
      },
    });
    await client.listEnvironments();
    expect(providerCalls).toBe(1);
  });

  test("propagates token provider failures and allows a later retry", async () => {
    let providerCalls = 0;
    const { fetch } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      accessToken: async () => {
        providerCalls += 1;
        if (providerCalls === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "tok-recovered";
      },
    });
    await expect(client.listEnvironments()).rejects.toThrow("token endpoint unavailable");
    await expect(client.listEnvironments()).resolves.toEqual({ value: [] });
    expect(providerCalls).toBe(2);
  });
});

describe("chaos: hostile inputs", () => {
  test("rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.listEnvironments()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls.length).toBe(0);
  });

  test("rejects encoded path traversal variants", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    for (const hostile of ["..%2Fetc", "%2e%2e", "a\\b", "x/y", "a%2Fb"]) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x/{name}", { name: hostile })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("rejects non-HTTP base URLs (SSRF)", () => {
    const client = new OrchidClient({ subscriptionId: SUB, baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
  });

  test("does not pollute Object.prototype through query parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", {}, JSON.parse('{"__proto__": "polluted"}'));
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x/{name}", {})).toThrow(
      "Missing required path parameter: name"
    );
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("returns isError for invalid tool input", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const result = await server.callTool("app_service_environments_get", { resourceGroupName: "rg-1" });
    expect(result.isError).toBe(true);
  });

  test("prefixes API errors with their HTTP status", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 }));
    const result = await server.callTool("app_service_environments_get", {
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      name: "ase-1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("rejects prototype-polluting tool payloads", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const hostile = JSON.parse('{"subscriptionId":"sub-123","__proto__":{"polluted":true}}');
    const result = await server.callTool("app_service_environments_list", hostile);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("keeps every MCP tool backed by a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("dispatches concurrent MCP calls with one shared token refresh", async () => {
    const gate = deferred<string>();
    let providerCalls = 0;
    const { fetch } = mockFetch(() => jsonResponse({ value: [] }));
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        subscriptionId: SUB,
        accessToken: () => {
          providerCalls += 1;
          return gate.promise;
        },
      })
    );
    const pending = Array.from({ length: 4 }, () =>
      server.callTool("app_service_environments_list_worker_pools", {
        subscriptionId: SUB,
        resourceGroupName: "rg-1",
        name: "ase-1",
      })
    );
    gate.resolve("tok-shared");
    const results = await Promise.all(pending);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
    expect(providerCalls).toBe(1);
  });
});
