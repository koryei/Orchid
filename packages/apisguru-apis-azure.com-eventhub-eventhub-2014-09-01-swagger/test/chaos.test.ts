import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, AuthError, OrchidClient, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { EVENT_HUB, NAMESPACE, NAMESPACE_RESOURCE, RESOURCE_GROUP, RULE, SUB_ID } from "./fixtures";

interface Seen {
  path: string;
  method: string;
  auth: string | null;
}

interface MockState {
  requests: Seen[];
  hits: number;
}

type Behaviour = (state: MockState, attempt: number) => Response | Promise<Response>;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A stateful Bun.serve mock whose behaviour changes per request. */
function startMock(behaviour: Behaviour) {
  const state: MockState = { requests: [], hits: 0 };
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      state.hits += 1;
      state.requests.push({
        path: url.pathname,
        method: request.method,
        auth: request.headers.get("authorization"),
      });
      return behaviour(state, state.hits);
    },
  });
  return {
    server,
    state,
    client: (options: Parameters<typeof createClient>[0] = {}) =>
      new OrchidClient({ baseUrl: `http://127.0.0.1:${server.port}`, subscriptionId: SUB_ID, ...options }),
  };
}

const NS_PARAMS = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE } as const;
const HUB_PARAMS = { ...NS_PARAMS, eventHubName: EVENT_HUB } as const;
const RULE_PARAMS = { ...NS_PARAMS, authorizationRuleName: RULE } as const;

const mocks: { stop(force?: boolean): void }[] = [];

function mock(behaviour: Behaviour) {
  const started = startMock(behaviour);
  mocks.push(started.server);
  return started;
}

afterEach(() => {
  while (mocks.length > 0) {
    mocks.pop()?.stop(true);
  }
});

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds then succeeds", async () => {
    const { client, state } = mock((_s, attempt) =>
      attempt === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }) : json(NAMESPACE_RESOURCE)
    );
    const started = Date.now();
    const result = await client({ maxRetries: 2 }).getNamespace(NS_PARAMS);
    expect(result.name).toBe(NAMESPACE);
    expect(state.hits).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("falls back to exponential base delay when Retry-After is absent", async () => {
    const { client, state } = mock((_s, attempt) =>
      attempt <= 2 ? json({ code: "Throttled" }, 429) : json(NAMESPACE_RESOURCE)
    );
    await client({ maxRetries: 3, baseDelayMs: 5 }).getNamespace(NS_PARAMS);
    expect(state.hits).toBe(3);
  });

  test("surfaces the 429 ApiError once retries are exhausted", async () => {
    const { client, state } = mock(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const error = await client({ maxRetries: 2, baseDelayMs: 1 })
      .getNamespace(NS_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(state.hits).toBe(3);
  });

  test("caps a hostile Retry-After header", async () => {
    const { client, state } = mock((_s, attempt) =>
      attempt === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "86400" }) : json(NAMESPACE_RESOURCE)
    );
    const started = Date.now();
    await client({ maxRetries: 1 }).getNamespace(NS_PARAMS);
    expect(state.hits).toBe(2);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} then recovers`, async () => {
      const { client, state } = mock((_s, attempt) =>
        attempt === 1 ? json({ code: `Outage${status}` }, status) : json(NAMESPACE_RESOURCE)
      );
      const result = await client({ maxRetries: 2, baseDelayMs: 1 }).getNamespace(NS_PARAMS);
      expect(result.name).toBe(NAMESPACE);
      expect(state.hits).toBe(2);
    });
  }

  test("gives up on a persistent 503 and reports the status", async () => {
    const { client, state } = mock(() => json({ code: "ServiceUnavailable" }, 503));
    const error = await client({ maxRetries: 1, baseDelayMs: 1 })
      .listNamespacesBySubscription()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(state.hits).toBe(2);
  });

  test("retries a transport-level failure (socket reset)", async () => {
    let calls = 0;
    const flaky = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("fetch failed: ECONNRESET");
      }
      return fetch(input, init);
    };
    const { client } = mock(() => json(NAMESPACE_RESOURCE));
    const result = await client({ fetch: flaky, maxRetries: 1, baseDelayMs: 1 }).getNamespace(NS_PARAMS);
    expect(result.name).toBe(NAMESPACE);
    expect(calls).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout rejects a hanging endpoint", async () => {
    const { client } = mock(() => new Promise<Response>(() => undefined));
    const error = await client({ timeoutMs: 25, maxRetries: 0 })
      .getNamespace(NS_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.toLowerCase()).toContain("timeout");
    }
  });

  test("caller abort stops retries on a hanging endpoint", async () => {
    const { client, state } = mock(() => new Promise<Response>(() => undefined));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const error = await client({ timeoutMs: 5_000, maxRetries: 3, baseDelayMs: 1 })
      .getNamespace(NS_PARAMS, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(state.hits).toBe(1);
  });

  test("an already-aborted signal never reaches the network", async () => {
    const { client, state } = mock(() => json(NAMESPACE_RESOURCE));
    const controller = new AbortController();
    controller.abort();
    await expect(client().getNamespace(NS_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(state.hits).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 rejects with ApiError", async () => {
    const { client } = mock(() => new Response('{"value":[', { status: 200 }));
    const error = await client({ maxRetries: 0 })
      .listOperations()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("malformed JSON on a failure is preserved as text", async () => {
    const { client } = mock(() => new Response("<html>gateway boom</html>", { status: 404 }));
    const error = await client({ maxRetries: 0 })
      .getNamespace(NS_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toBe("<html>gateway boom</html>");
    }
  });

  test("truncated JSON body mid-stream is rejected", async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value": [{"id": "a"'));
        controller.close();
      },
    });
    const { client } = mock(() => new Response(body, { status: 200 }));
    await expect(client({ maxRetries: 0 }).listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("empty 204 responses resolve to undefined", async () => {
    const { client, state } = mock(() => new Response(null, { status: 204 }));
    const shared = client();
    const deleted = await shared.deleteEventHub(HUB_PARAMS);
    expect(deleted).toBeUndefined();
    const result = await createMcpServer(shared).callTool("consumer_groups_delete", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      eventHubName: EVENT_HUB,
      consumerGroupName: "cg-chaos",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(state.hits).toBe(2);
  });
});

describe("chaos: OAuth token refresh races", () => {
  test("concurrent requests share exactly one refresh", async () => {
    let refreshes = 0;
    const { client } = mock(() => json(NAMESPACE_RESOURCE));
    const shared = client({
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([shared.getNamespace(NS_PARAMS), shared.getNamespace(NS_PARAMS), shared.getEventHub(HUB_PARAMS)]);
    expect(refreshes).toBe(1);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const { client } = mock(() => json(NAMESPACE_RESOURCE));
    const shared = client({
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "token-recovered";
      },
    });
    await expect(shared.getNamespace(NS_PARAMS)).rejects.toThrow("refresh exploded");
    const recovered = await shared.getNamespace(NS_PARAMS);
    expect(recovered.name).toBe(NAMESPACE);
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe the failed refresh and recover afterwards", async () => {
    let attempts = 0;
    const { client, state } = mock(() => json(NAMESPACE_RESOURCE));
    const shared = client({
      accessToken: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "token-2";
      },
    });
    const results = await Promise.allSettled([
      shared.getNamespace(NS_PARAMS),
      shared.getNamespace(NS_PARAMS),
      shared.getNamespace(NS_PARAMS),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await shared.getNamespace(NS_PARAMS);
    expect(attempts).toBe(2);
    expect(state.requests.at(-1)?.auth).toBe("Bearer token-2");
  });

  test("a 401 surfaces AuthError and the next request refreshes again", async () => {
    let refreshes = 0;
    const { client } = mock((_s, attempt) =>
      attempt === 1 ? json({ code: "ExpiredToken" }, 401) : json(NAMESPACE_RESOURCE)
    );
    const shared = client({
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const error = await shared.getNamespace(NS_PARAMS).catch((err: unknown) => err);
    expect(error instanceof AuthError).toBe(true);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ code: "ExpiredToken" });
    }
    const retried = await shared.getNamespace(NS_PARAMS);
    expect(retried.name).toBe(NAMESPACE);
    expect(refreshes).toBe(2);
  });

  test("refreshed tokens are redacted from transport errors", async () => {
    const { client } = mock(() => new Promise<Response>(() => undefined));
    const secret = "rotated-secret-value";
    const shared = client({
      accessToken: async () => secret,
      timeoutMs: 20,
      maxRetries: 0,
    });
    const error = await shared.getNamespace(NS_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
    }
  });

  test("static tokens are never refreshed", async () => {
    const { client, state } = mock(() => json(NAMESPACE_RESOURCE));
    const shared = client({ accessToken: "static-token" });
    await shared.getNamespace(NS_PARAMS);
    await shared.getNamespace(NS_PARAMS);
    expect(state.requests.map((entry) => entry.auth)).toEqual(["Bearer static-token", "Bearer static-token"]);
  });
});

describe("chaos: MCP tool failures under load", () => {
  test("tools report 429 exhaustion as an error result", async () => {
    const { client } = mock(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const result = await createMcpServer(client({ maxRetries: 1, baseDelayMs: 1 })).callTool(
      "namespaces_get_authorization_rule",
      { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE, authorizationRuleName: RULE }
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("tools report malformed payloads as an error result", async () => {
    const { client } = mock(() => new Response("{broken", { status: 200 }));
    const result = await createMcpServer(client({ maxRetries: 0 })).callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("tools reject prototype pollution payloads before dispatch", async () => {
    const { client, state } = mock(() => json(NAMESPACE_RESOURCE));
    const polluted = JSON.parse(`{"subscriptionId":"${SUB_ID}","__proto__":{"x":1}}`);
    const result = await createMcpServer(client()).callTool("namespaces_list_by_subscription", polluted);
    expect(result.isError).toBe(true);
    expect(state.hits).toBe(0);
  });

  test("tools reject path traversal in path parameters", async () => {
    const { client, state } = mock(() => json(NAMESPACE_RESOURCE));
    const result = await createMcpServer(client()).callTool("namespaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: "../../etc",
    });
    expect(result.isError).toBe(true);
    expect(state.hits).toBe(0);
    expect(await createMcpServer(client()).callTool("nope", {})).toMatchObject({ isError: true });
  });
});
