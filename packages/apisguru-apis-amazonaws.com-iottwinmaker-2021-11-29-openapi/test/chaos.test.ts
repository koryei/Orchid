/**
 * Stateful chaos mock HTTP, transient outage, timeout and OAuth refresh-race
 * tests for the TwinMaker SDK and MCP server.
 */
import { describe, expect, test } from "bun:test";
import {
  TwinMakerApiError,
  TwinMakerClient,
  parseRetryAfter,
  segment,
  type JsonObject,
  type TokenProvider,
} from "../src/client";
import { callTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Fetch implementation that rejects as soon as its signal aborts. */
function hangingFetch(): typeof globalThis.fetch {
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === undefined || signal === null) {
        return;
      }
      if (signal.aborted) {
        reject(new DOMException("aborted", "AbortError"));
        return;
      }
      signal.addEventListener("abort", () => {
        reject(new DOMException("aborted", "AbortError"));
      });
    });
  return impl as typeof globalThis.fetch;
}

/** Counting token provider used by the single-flight refresh races. */
function tokenProvider(initial: string | null): TokenProvider & {
  refreshes: number;
  token: string | null;
} {
  const state = {
    refreshes: 0,
    token: initial,
    getToken(): string | null {
      return state.token;
    },
    async refreshToken(): Promise<string> {
      state.refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      state.token = `tok-${state.refreshes}`;
      return state.token;
    },
  };
  return state;
}

function nextTokenOf(response: JsonObject): string | undefined {
  const token = response.nextToken;
  return typeof token === "string" ? token : undefined;
}

const BASE = "https://iottwinmaker.us-east-1.amazonaws.com";
const ROLE_ARN = "arn:aws:iam::123456789012:role/TwinMakerExecution";

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After seconds is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
        : json({ workspaceId: "ws-1" })
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 2 });

    const res = await client.getWorkspace("ws-1");

    expect(res.workspaceId).toBe("ws-1");
    expect(calls).toHaveLength(2);
  });

  test("429 honours an HTTP-date Retry-After in the past without waiting", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? new Response("", { status: 429, headers: { "Retry-After": past } })
        : json({ pricingMode: "BASIC" })
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 1 });

    const started = Date.now();
    const res = await client.getPricingPlan();

    expect(res.pricingMode).toBe("BASIC");
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("Retry-After delay is capped by maxRetryDelayMs", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? new Response("", { status: 429, headers: { "Retry-After": "120" } })
        : json({ sceneId: "s-1" })
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 1, maxRetryDelayMs: 5 });

    const started = Date.now();
    const res = await client.getScene("ws-1", "s-1");

    expect(res.sceneId).toBe("s-1");
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("exhausted 429 retries surface a TwinMakerApiError with status 429", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.getPricingPlan();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(TwinMakerApiError);
    expect((caught as TwinMakerApiError).status).toBe(429);
    expect(calls).toHaveLength(3);
  });

  test("502 Bad Gateway is retried before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index < 2 ? new Response("bad gateway", { status: 502 }) : json({ entityId: "e-1" })
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 2 });

    const res = await client.getEntity("ws-1", "e-1");

    expect(res.entityId).toBe("e-1");
    expect(calls).toHaveLength(3);
  });

  test("503 Service Unavailable twice then success", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index < 2 ? new Response("unavailable", { status: 503 }) : json({ sceneId: "s-2" })
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 3 });

    const res = await client.getScene("ws-1", "s-2");

    expect(res.sceneId).toBe("s-2");
    expect(calls).toHaveLength(3);
  });

  test("504 Gateway Timeout is retried and finally throws", async () => {
    const { fetch, calls } = mockFetch(() => new Response("timeout", { status: 504 }));
    const client = new TwinMakerClient({ fetch, maxRetries: 1 });

    await expect(client.getWorkspace("ws-1")).rejects.toBeInstanceOf(TwinMakerApiError);
    expect(calls).toHaveLength(2);
  });

  test("500 Internal Server Error is treated as transient", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? new Response("boom", { status: 500 }) : json({ state: "ACTIVE" })
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 1 });

    const res = await client.deleteWorkspace("ws-1");

    expect(res.state).toBe("ACTIVE");
    expect(calls).toHaveLength(2);
  });

  test("400 Bad Request is never retried", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad" }, 400)
    );
    const client = new TwinMakerClient({ fetch, maxRetries: 3 });

    await expect(client.getWorkspace("ws-1")).rejects.toBeInstanceOf(TwinMakerApiError);
    expect(calls).toHaveLength(1);
  });

  test("network errors are retried and can recover", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ workspaceId: "ws-9" });
    });
    const client = new TwinMakerClient({ fetch, maxRetries: 2 });

    const res = await client.getWorkspace("ws-9");

    expect(res.workspaceId).toBe("ws-9");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: payload edge cases", () => {
  test("204 No Content resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new TwinMakerClient({ fetch });

    const res = await client.deleteScene("ws-1", "s-1");

    expect(res).toBeUndefined();
  });

  test("malformed JSON on a 200 response falls back to the raw text", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response('{"workspaceId": ', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new TwinMakerClient({ fetch });

    const res = await client.getWorkspace("ws-1");

    expect(typeof res).toBe("string");
    expect(res as unknown as string).toBe('{"workspaceId": ');
  });

  test("malformed JSON on an error response is preserved in the error body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 418 }));
    const client = new TwinMakerClient({ fetch });

    let caught: unknown;
    try {
      await client.getWorkspace("ws-1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(TwinMakerApiError);
    expect((caught as TwinMakerApiError).status).toBe(418);
    expect((caught as TwinMakerApiError).body).toBe("<html>oops</html>");
  });

  test("empty body on a 200 response resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new TwinMakerClient({ fetch });

    const res = await client.getPricingPlan();

    expect(res).toBeUndefined();
  });

  test("prototype-pollution keys in a request body are serialised verbatim", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new TwinMakerClient({ fetch });
    const body = JSON.parse('{"__proto__":{"polluted":true},"constructor":"x"}') as JsonObject;

    await client.updatePricingPlan({ ...body, pricingMode: "BASIC" });

    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(sent.pricingMode).toBe("BASIC");
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("CRLF in a path parameter cannot inject a header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TwinMakerClient({ fetch, headers: { "X-Trace": "abc" } });

    await client.getScene("ws-1", "s\r\nX-Evil: 1");

    expect(calls[0]?.url).toBe(`${BASE}/workspaces/ws-1/scenes/s%0D%0AX-Evil%3A%201`);
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });

  test("path traversal in a path parameter stays inside the endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TwinMakerClient({ fetch });

    await client.getEntity("ws-1", "../../pricingplan");

    expect(calls[0]?.url).toBe(`${BASE}/workspaces/ws-1/entities/..%2F..%2Fpricingplan`);
    expect(new URL(calls[0]?.url ?? BASE).pathname).toBe(
      "/workspaces/ws-1/entities/..%2F..%2Fpricingplan"
    );
    expect(segment("../pricingplan")).toBe("..%2Fpricingplan");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const client = new TwinMakerClient({ fetch: hangingFetch(), timeoutMs: 1, maxRetries: 0 });

    await expect(client.getPricingPlan()).rejects.toThrow();
  });

  test("timeouts are retried until maxRetries is exhausted", async () => {
    let attempts = 0;
    const fetchImpl = ((_input: string | URL | Request, init?: RequestInit) => {
      attempts += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    }) as typeof globalThis.fetch;
    const client = new TwinMakerClient({ fetch: fetchImpl, timeoutMs: 1, maxRetries: 2 });

    await expect(client.getPricingPlan()).rejects.toThrow();
    expect(attempts).toBe(3);
  });

  test("an external abort stops further retries", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => {
      controller.abort();
      return new Response("unavailable", { status: 503 });
    });
    const client = new TwinMakerClient({ fetch, maxRetries: 3, signal: controller.signal });

    await expect(client.getWorkspace("ws-1")).rejects.toBeInstanceOf(TwinMakerApiError);
    expect(calls).toHaveLength(1);
  });

  test("a per-request signal overrides the client signal", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => json({ workspaceId: "ws-2" }));
    const client = new TwinMakerClient({ fetch, signal: new AbortController().signal });
    controller.abort();

    const res = await client.getWorkspace("ws-2", { signal: controller.signal });

    expect(res.workspaceId).toBe("ws-2");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: OAuth refresh race", () => {
  test("concurrent 401s trigger exactly one single-flight refresh", async () => {
    const auth = tokenProvider("stale");
    const { fetch } = mockFetch((call) =>
      call.headers.get("Authorization") === `Bearer ${auth.token}` && auth.token !== "stale"
        ? json({ workspaceId: "ws-1" })
        : json({ __type: "UnauthorizedException" }, 401)
    );
    const client = new TwinMakerClient({ fetch, auth });

    const results = await Promise.all([
      client.getWorkspace("ws-1"),
      client.getWorkspace("ws-1"),
      client.getWorkspace("ws-1"),
      client.getWorkspace("ws-1"),
      client.getWorkspace("ws-1"),
    ]);

    expect(auth.refreshes).toBe(1);
    expect(results.map((r) => r.workspaceId)).toEqual(["ws-1", "ws-1", "ws-1", "ws-1", "ws-1"]);
  });

  test("the refreshed token is attached to the retried request", async () => {
    const auth = tokenProvider("old");
    const seen: Array<string | null> = [];
    const { fetch } = mockFetch((call) => {
      const header = call.headers.get("Authorization");
      seen.push(header);
      return header === "Bearer tok-1" ? json({ ok: true }) : json({}, 401);
    });
    const client = new TwinMakerClient({ fetch, auth });

    await client.getPricingPlan();

    expect(seen).toEqual(["Bearer old", "Bearer tok-1"]);
  });

  test("a second 401 after a refresh is not refreshed again", async () => {
    const auth = tokenProvider("stale");
    const { fetch, calls } = mockFetch(() => json({}, 401));
    const client = new TwinMakerClient({ fetch, auth, maxRetries: 0 });

    await expect(client.getWorkspace("ws-1")).rejects.toBeInstanceOf(TwinMakerApiError);
    expect(auth.refreshes).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("a failing refresh propagates the provider error", async () => {
    const failing: TokenProvider = {
      getToken: () => "stale",
      refreshToken: () => Promise.reject(new Error("refresh denied")),
    };
    const { fetch } = mockFetch(() => json({}, 401));
    const client = new TwinMakerClient({ fetch, auth: failing, maxRetries: 0 });

    await expect(client.getWorkspace("ws-1")).rejects.toThrow("refresh denied");
  });

  test("no token provider means no Authorization header and no refresh", async () => {
    const { fetch, calls } = mockFetch(() => json({ workspaceId: "ws-1" }));
    const client = new TwinMakerClient({ fetch });

    await client.getWorkspace("ws-1");

    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("a caller-supplied Authorization header wins over the provider token", async () => {
    const auth = tokenProvider("tok-0");
    const { fetch, calls } = mockFetch(() => json({ workspaceId: "ws-1" }));
    const client = new TwinMakerClient({ fetch, auth, headers: { Authorization: "AWS4 sig" } });

    await client.getWorkspace("ws-1");

    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4 sig");
  });

  test("a refresh storm settles and later requests still succeed", async () => {
    const auth = tokenProvider("stale");
    const { fetch } = mockFetch((call) =>
      call.headers.get("Authorization") === `Bearer ${auth.token}` && auth.token !== "stale"
        ? json({ ok: true })
        : json({}, 401)
    );
    const client = new TwinMakerClient({ fetch, auth });

    await Promise.all([client.getPricingPlan(), client.getPricingPlan(), client.getPricingPlan()]);
    const first = auth.refreshes;
    auth.token = "stale";
    await client.getPricingPlan();

    expect(first).toBe(1);
    expect(auth.refreshes).toBe(2);
  });
});

describe("chaos: stateful mock server", () => {
  interface State {
    workspaces: Map<string, JsonObject>;
    entities: Map<string, JsonObject>;
    calls: number;
    failNext: number;
  }

  function statefulServer(state: State): typeof globalThis.fetch {
    const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      state.calls += 1;
      if (state.failNext > 0) {
        state.failNext -= 1;
        return new Response("overloaded", {
          status: 503,
          headers: { "Retry-After": "0" },
        });
      }
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const parsed = new URL(url);
      const path = parsed.pathname;
      const method = init?.method ?? "GET";
      const body =
        typeof init?.body === "string" ? (JSON.parse(init.body) as JsonObject) : ({} as JsonObject);
      const workspaceMatch = /^\/workspaces\/([^/]+)$/.exec(path);
      const entityMatch = /^\/workspaces\/([^/]+)\/entities\/([^/]+)$/.exec(path);

      if (workspaceMatch !== null && method === "POST") {
        const id = decodeURIComponent(workspaceMatch[1] ?? "");
        const stored = { workspaceId: id, ...body, updateDateTime: "2024-01-01T00:00:00Z" };
        state.workspaces.set(id, stored);
        return json(stored);
      }
      if (workspaceMatch !== null && method === "GET") {
        const id = decodeURIComponent(workspaceMatch[1] ?? "");
        const stored = state.workspaces.get(id);
        if (stored === undefined) {
          return json({ __type: "ResourceNotFoundException", message: "gone" }, 404);
        }
        return json(stored);
      }
      if (entityMatch !== null && method === "PUT") {
        const key = `${decodeURIComponent(entityMatch[1] ?? "")}/${decodeURIComponent(entityMatch[2] ?? "")}`;
        const stored = { entityId: entityMatch[2], ...body, generation: state.calls };
        state.entities.set(key, stored);
        return json(stored);
      }
      if (path === "/workspaces-list" && method === "POST") {
        const all = [...state.workspaces.values()];
        const cursor = parsed.searchParams.get("nextToken");
        const offset = cursor === null ? 0 : Number(cursor);
        const size = 1;
        const page = all.slice(offset, offset + size);
        const next = offset + size < all.length ? String(offset + size) : undefined;
        return json({ workspaceSummaries: page, nextToken: next });
      }
      return json({ __type: "NotFound" }, 404);
    };
    return impl as typeof globalThis.fetch;
  }

  test("pagination cursor advances deterministically across a stateful server", async () => {
    const state: State = { workspaces: new Map(), entities: new Map(), calls: 0, failNext: 0 };
    const client = new TwinMakerClient({ fetch: statefulServer(state) });

    await client.createWorkspace("ws-a", { s3Location: "s3://a", role: ROLE_ARN });
    await client.createWorkspace("ws-b", { s3Location: "s3://b", role: ROLE_ARN });

    const first = await client.listWorkspaces({}, { maxResults: "1" });
    const second = await client.listWorkspaces(
      {},
      { maxResults: "1", nextToken: nextTokenOf(first) }
    );

    expect((first.workspaceSummaries as JsonObject[])[0]?.workspaceId).toBe("ws-a");
    expect(nextTokenOf(second)).toBeUndefined();
    expect((second.workspaceSummaries as JsonObject[])[0]?.workspaceId).toBe("ws-b");
  });

  test("a transient 503 from the stateful server is retried without duplicating state", async () => {
    const state: State = { workspaces: new Map(), entities: new Map(), calls: 0, failNext: 1 };
    const client = new TwinMakerClient({ fetch: statefulServer(state), maxRetries: 2 });

    const created = await client.createWorkspace("ws-c", {
      s3Location: "s3://c",
      role: ROLE_ARN,
    });
    const fetched = await client.getWorkspace("ws-c");

    expect(created.workspaceId).toBe("ws-c");
    expect(fetched.workspaceId).toBe("ws-c");
    expect(state.workspaces.size).toBe(1);
  });

  test("a missing workspace surfaces the 404 error body", async () => {
    const state: State = { workspaces: new Map(), entities: new Map(), calls: 0, failNext: 0 };
    const client = new TwinMakerClient({ fetch: statefulServer(state) });

    let caught: unknown;
    try {
      await client.getWorkspace("nope");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(TwinMakerApiError);
    expect((caught as TwinMakerApiError).status).toBe(404);
    expect(((caught as TwinMakerApiError).body as JsonObject).__type).toBe(
      "ResourceNotFoundException"
    );
  });

  test("stateful entity updates are visible across calls", async () => {
    const state: State = { workspaces: new Map(), entities: new Map(), calls: 0, failNext: 0 };
    const client = new TwinMakerClient({ fetch: statefulServer(state) });

    const first = await client.updateEntity("ws-1", "e-1", { description: "one" });
    const second = await client.updateEntity("ws-1", "e-1", { description: "two" });

    expect(first.description).toBe("one");
    expect(second.description).toBe("two");
    expect(Number(second.generation) > Number(first.generation)).toBe(true);
  });

  test("MCP tool dispatch rides through the chaos transport", async () => {
    const state: State = { workspaces: new Map(), entities: new Map(), calls: 0, failNext: 2 };
    const client = new TwinMakerClient({ fetch: statefulServer(state), maxRetries: 3 });

    const result = (await callTool(
      "CreateWorkspace",
      { workspaceId: "ws-mcp", s3Location: "s3://m", role: ROLE_ARN },
      client
    )) as JsonObject;

    expect(result.workspaceId).toBe("ws-mcp");
    expect(state.calls).toBeGreaterThanOrEqual(3);
  });
});

describe("parseRetryAfter", () => {
  test("parses delta-seconds, HTTP dates and rejects garbage", () => {
    expect(parseRetryAfter("3")).toBe(3000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
    expect(parseRetryAfter(new Date(Date.now() - 1000).toUTCString())).toBe(0);
  });
});
