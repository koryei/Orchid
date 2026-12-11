import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  AssuredWorkloadsApiError,
  AssuredWorkloadsClient,
  AssuredWorkloadsTransportError,
  backoffDelay,
  retryAfterSeconds,
} from "../src/client";
import { callTool } from "../src/mcp";
import { TokenRefresher } from "../src/security";

interface ServerHit {
  method: string;
  route: string;
  authorization: string | null;
}

const hits: ServerHit[] = [];
const counters = new Map<string, number>();
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function bump(key: string): number {
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return next;
}

function hitsFor(route: string): ServerHit[] {
  return hits.filter((hit) => hit.route === route);
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function text(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

const GOOGLE_ERROR = (code: number, message: string): unknown => ({
  error: { code, message, status: code >= 500 ? "UNAVAILABLE" : "INVALID_ARGUMENT" },
});

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const route = url.pathname.replace(/^\/v1beta1\//, "").split("/")[0] ?? "";
      hits.push({
        method: request.method,
        route,
        authorization: request.headers.get("Authorization"),
      });
      switch (route) {
        case "chaos-429": {
          const n = bump(route);
          if (n <= 2) {
            return text("rate limited", 429, { "Retry-After": "0" });
          }
          return json({ name: route, category: "Location", state: "UNRESOLVED" });
        }
        case "chaos-429-date": {
          const n = bump(route);
          if (n === 1) {
            const past = new Date(Date.now() - 5_000).toUTCString();
            return text("rate limited", 429, { "Retry-After": past });
          }
          return json({ name: route });
        }
        case "chaos-429-always":
          bump(route);
          return text("rate limited", 429, { "Retry-After": "0" });
        case "chaos-502": {
          const n = bump(route);
          return n === 1 ? text("bad gateway", 502) : json({ name: route });
        }
        case "chaos-503": {
          const n = bump(route);
          return n <= 2 ? json(GOOGLE_ERROR(503, "backend unavailable"), 503) : json({ name: route });
        }
        case "chaos-504": {
          const n = bump(route);
          return n === 1 ? text("gateway timeout", 504) : json({ name: route });
        }
        case "chaos-500": {
          const n = bump(route);
          return n === 1 ? text("internal", 500) : json({ name: route });
        }
        case "chaos-408": {
          const n = bump(route);
          return n === 1 ? text("request timeout", 408) : json({ name: route });
        }
        case "chaos-503-retryinfo": {
          const n = bump(route);
          if (n === 1) {
            return json(
              { error: { code: 503, message: "slow down", details: [{ retryDelay: "0s" }] } },
              503
            );
          }
          return json({ name: route });
        }
        case "chaos-503-html": {
          const n = bump(route);
          return n === 1 ? text("<html>upstream exploded</html>", 503) : json({ name: route });
        }
        case "chaos-400":
          bump(route);
          return json(GOOGLE_ERROR(400, "bad workload name"), 400);
        case "chaos-400-html":
          bump(route);
          return text("<html>bad request</html>", 400);
        case "chaos-401":
          bump(route);
          return json(GOOGLE_ERROR(401, "invalid credentials"), 401);
        case "chaos-hang":
          bump(route);
          return await new Promise<Response>(() => {});
        case "chaos-malformed":
          bump(route);
          return text('{"name": "truncated', 200);
        case "chaos-empty-200":
          bump(route);
          return new Response(null, { status: 200 });
        case "chaos-204":
          bump(route);
          return new Response(null, { status: 204 });
        case "chaos-workloads": {
          const n = bump(route);
          return n === 1
            ? text("unavailable", 503)
            : json({ workloads: [{ name: "organizations/1/locations/x/workloads/aw-1" }] });
        }
        case "chaos-oauth": {
          const auth = request.headers.get("Authorization");
          return auth === "Bearer token-2"
            ? json({ name: "oauth-ok" })
            : json(GOOGLE_ERROR(401, "stale token"), 401);
        }
        default:
          return json(GOOGLE_ERROR(404, `no chaos route ${route}`), 404);
      }
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: Partial<ConstructorParameters<typeof AssuredWorkloadsClient>[0]> = {}) {
  return new AssuredWorkloadsClient({
    baseUrl,
    maxRetries: 2,
    retryBaseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error;
  }
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("backs off as many times as the server demands, then succeeds", async () => {
    const res = await client().getViolation({ name: "chaos-429" });
    expect(res.name).toBe("chaos-429");
    expect(hitsFor("chaos-429")).toHaveLength(3);
  });

  test("honours an HTTP-date Retry-After header", async () => {
    const res = await client().getViolation({ name: "chaos-429-date" });
    expect(res.name).toBe("chaos-429-date");
    expect(hitsFor("chaos-429-date")).toHaveLength(2);
  });

  test("gives up after the retry budget and surfaces the 429", async () => {
    const before = hitsFor("chaos-429-always").length;
    const error = await capture(
      client({ maxRetries: 1 }).getViolation({ name: "chaos-429-always" })
    );
    expect(error).toBeInstanceOf(AssuredWorkloadsApiError);
    expect((error as AssuredWorkloadsApiError).status).toBe(429);
    expect(hitsFor("chaos-429-always").length - before).toBe(2);
  });

  test("caps an absurd Retry-After at maxRetryDelayMs", async () => {
    const error = await capture(
      client({ maxRetries: 0, maxRetryDelayMs: 5 }).getViolation({ name: "chaos-429-always" })
    );
    expect(error).toBeInstanceOf(AssuredWorkloadsApiError);
    expect(backoffDelay(0, 50, 3600, 2_000)).toBe(2_000);
    expect(backoffDelay(0, 50, 3600)).toBe(2_000);
    expect(retryAfterSeconds(new Headers(), { error: { details: [{ retryDelay: "3s" }] } })).toBe(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 and returns the recovered payload", async () => {
    const res = await client().getViolation({ name: "chaos-502" });
    expect(res.name).toBe("chaos-502");
    expect(hitsFor("chaos-502")).toHaveLength(2);
  });

  test("retries a 503 JSON error twice before succeeding", async () => {
    const res = await client().getViolation({ name: "chaos-503" });
    expect(res.name).toBe("chaos-503");
    expect(hitsFor("chaos-503")).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const res = await client().getViolation({ name: "chaos-504" });
    expect(res.name).toBe("chaos-504");
    expect(hitsFor("chaos-504")).toHaveLength(2);
  });

  test("retries a 500 and a 408", async () => {
    expect((await client().getViolation({ name: "chaos-500" })).name).toBe("chaos-500");
    expect((await client().getViolation({ name: "chaos-408" })).name).toBe("chaos-408");
    expect(hitsFor("chaos-500")).toHaveLength(2);
    expect(hitsFor("chaos-408")).toHaveLength(2);
  });

  test("reads a google.rpc.RetryInfo retryDelay when no header is present", async () => {
    const res = await client().getViolation({ name: "chaos-503-retryinfo" });
    expect(res.name).toBe("chaos-503-retryinfo");
    expect(hitsFor("chaos-503-retryinfo")).toHaveLength(2);
  });

  test("retries an HTML 503 body and keeps the raw text out of the success path", async () => {
    const res = await client().getViolation({ name: "chaos-503-html" });
    expect(res.name).toBe("chaos-503-html");
    expect(hitsFor("chaos-503-html")).toHaveLength(2);
  });

  test("does not retry a 400 client error", async () => {
    const error = await capture(client().getViolation({ name: "chaos-400" }));
    expect(error).toBeInstanceOf(AssuredWorkloadsApiError);
    const apiError = error as AssuredWorkloadsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe(400);
    expect(hitsFor("chaos-400")).toHaveLength(1);
  });

  test("keeps a non-JSON error body verbatim and still exposes the status", async () => {
    const error = await capture(client().getViolation({ name: "chaos-400-html" }));
    const apiError = error as AssuredWorkloadsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toBe("<html>bad request</html>");
  });

  test("does not retry a 401", async () => {
    const error = await capture(client().getViolation({ name: "chaos-401" }));
    expect((error as AssuredWorkloadsApiError).status).toBe(401);
    expect(hitsFor("chaos-401")).toHaveLength(1);
  });
});

describe("chaos: timeouts via AbortController", () => {
  test("aborts a hanging request and reports a transport error", async () => {
    const error = await capture(
      client({ timeoutMs: 20, maxRetries: 0 }).getViolation({ name: "chaos-hang" })
    );
    expect(error).toBeInstanceOf(AssuredWorkloadsTransportError);
    expect((error as AssuredWorkloadsTransportError).message).toContain("timed out");
  });

  test("retries a timeout up to maxRetries before failing", async () => {
    const before = hitsFor("chaos-hang").length;
    const error = await capture(
      client({ timeoutMs: 20, maxRetries: 1 }).getViolation({ name: "chaos-hang" })
    );
    expect(error).toBeInstanceOf(AssuredWorkloadsTransportError);
    expect(hitsFor("chaos-hang").length - before).toBe(2);
  });

  test("an external abort stops the retry loop immediately", async () => {
    const controller = new AbortController();
    const before = hitsFor("chaos-hang").length;
    const pending = client({ timeoutMs: 5_000, maxRetries: 3 }).getViolation(
      { name: "chaos-hang" },
      { signal: controller.signal }
    );
    setTimeout(() => controller.abort(), 10);
    const error = await capture(pending);
    expect(error).toBeInstanceOf(Error);
    expect(hitsFor("chaos-hang").length - before).toBe(1);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("rejects a truncated JSON success body with a transport error", async () => {
    const error = await capture(client().getViolation({ name: "chaos-malformed" }));
    expect(error).toBeInstanceOf(AssuredWorkloadsTransportError);
    expect((error as AssuredWorkloadsTransportError).path).toContain("chaos-malformed");
  });

  test("decodes an empty 204 body to an empty object", async () => {
    const res = await client().deleteWorkload({ name: "chaos-204" });
    expect(res).toEqual({});
  });

  test("decodes an empty 200 body to an empty object", async () => {
    const res = await client().deleteWorkload({ name: "chaos-empty-200" });
    expect(res).toEqual({});
  });
});

describe("chaos: OAuth single-flight refresh race", () => {
  test("concurrent refreshes share one token and one network round trip", async () => {
    let refreshes = 0;
    const refresher = new TokenRefresher(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 8 }, () => refresher.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a failed refresh is not cached and the next call retries it", async () => {
    let attempts = 0;
    const refresher = new TokenRefresher(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });
    expect(await capture(refresher.get())).toBeInstanceOf(Error);
    expect(await refresher.get()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("invalidate during an in-flight refresh never caches the stale token", async () => {
    let issued = 0;
    const refresher = new TokenRefresher(async () => {
      issued += 1;
      const mine = issued;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return `token-${mine}`;
    });
    const stale = refresher.get();
    refresher.invalidate();
    const fresh = refresher.get();
    expect(await stale).toBe("token-1");
    expect(await fresh).toBe("token-2");
    expect(refresher.current).toBe("token-2");
  });

  test("a client with a refreshed token clears a 401 after refresh", async () => {
    let refreshes = 0;
    const refresher = new TokenRefresher(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    const first = await client({ accessToken: await refresher.get() })
      .getViolation({ name: "chaos-oauth" })
      .catch((error: unknown) => error);
    expect(first).toBeInstanceOf(AssuredWorkloadsApiError);
    refresher.invalidate();
    const retried = await client({ accessToken: await refresher.get() }).getViolation({
      name: "chaos-oauth",
    });
    expect(retried.name).toBe("oauth-ok");
  });

  test("MCP dispatch inherits the retry behaviour of the SDK", async () => {
    const sdk = client();
    const res = (await callTool("listWorkloads", { parent: "chaos-workloads" }, sdk)) as {
      workloads?: Array<{ name?: string }>;
    };
    expect(res.workloads?.[0]?.name).toContain("workloads/aw-1");
    expect(hitsFor("chaos-workloads")).toHaveLength(2);
  });
});
