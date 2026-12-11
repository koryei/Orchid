import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, TrainingClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Stateful chaos mock: a local HTTP server whose behaviour changes per request.
 *
 * The first path segment after the API base selects a scenario, so every test
 * drives its own fault while the SDK talks to a real socket.
 */

interface Hit {
  readonly scenario: string;
  readonly path: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly at: number;
}

const hits: Hit[] = [];
const counters = new Map<string, number>();

let hangReleases: Array<() => void> = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

function tick(scenario: string): number {
  const next = (counters.get(scenario) ?? 0) + 1;
  counters.set(scenario, next);
  return next;
}

function hitsFor(scenario: string): readonly Hit[] {
  return hits.filter((hit) => hit.scenario === scenario);
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers });
}

function route(scenario: string): Response | Promise<Response> {
  const attempt = tick(scenario);

  if (scenario.startsWith("hang")) {
    return new Promise<Response>((resolve) => {
      hangReleases.push(() => resolve(json({ late: true })));
    });
  }
  if (scenario.startsWith("ratelimit-gap")) {
    return attempt <= 2
      ? json({ message: "slow down" }, 429, { "Retry-After": "1" })
      : json([{ id: "d1", name: "Retail" }]);
  }
  if (scenario.startsWith("ratelimit")) {
    return attempt <= 2 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "d1" }]);
  }
  if (scenario.startsWith("bogus-retry-after")) {
    return attempt === 1
      ? json({ message: "slow down" }, 429, { "Retry-After": "soon" })
      : json([{ id: "d1" }]);
  }
  if (scenario.startsWith("huge-retry-after")) {
    return attempt === 1
      ? json({ message: "slow down" }, 429, { "Retry-After": "3600" })
      : json([{ id: "d1" }]);
  }
  if (scenario.startsWith("always-429")) {
    return json({ message: "too many" }, 429);
  }
  if (scenario.startsWith("flaky-502")) {
    return attempt <= 2 ? new Response("bad gateway", { status: 502 }) : json({ id: "p1", name: "Recovered" });
  }
  if (scenario.startsWith("flaky-503")) {
    return attempt <= 1 ? new Response("unavailable", { status: 503 }) : json({ id: "p1" });
  }
  if (scenario.startsWith("flaky-504")) {
    return attempt <= 1 ? new Response("gateway timeout", { status: 504 }) : json({ id: "p1" });
  }
  if (scenario.startsWith("down-503")) {
    return new Response("unavailable", { status: 503 });
  }
  if (scenario.startsWith("malformed-ok")) {
    return new Response('{"id": ', { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (scenario.startsWith("malformed-error")) {
    return new Response("<html>oops</html>", { status: 500 });
  }
  if (scenario.startsWith("empty-204")) {
    return new Response(null, { status: 204 });
  }
  if (scenario.startsWith("empty-200")) {
    return new Response("", { status: 200 });
  }
  if (scenario.startsWith("truncated")) {
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('[{"id": "a"}, {"id": '));
          controller.close();
        },
      }),
      { status: 200 }
    );
  }
  if (scenario === "oauth-refresh") {
    return attempt === 1 ? json({ code: "ExpiredToken" }, 401) : json({ ok: true });
  }
  if (scenario.startsWith("unauthorized")) {
    return json({ code: "Unauthorized" }, 401);
  }
  if (scenario.startsWith("count")) {
    return json(7);
  }
  return json({ ok: true });
}

const PREFIX = "/customvision/v2.2/Training";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    idleTimeout: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const rest = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length) : url.pathname;
      const segments = rest.split("/").filter(Boolean);
      const scenario = segments[0] ?? "";
      hits.push({
        scenario,
        path: rest,
        method: request.method,
        headers: Object.fromEntries(request.headers.entries()),
        at: Date.now(),
      });
      return route(scenario);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}${PREFIX}`;
});

afterAll(() => {
  for (const release of hangReleases) release();
  hangReleases = [];
  server?.stop(true);
});

interface ClientOverrides {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  maxDelayMs?: number;
  tokenProvider?: () => Promise<string>;
}

function clientAt(scenario: string, overrides: ClientOverrides = {}): TrainingClient {
  return new TrainingClient({
    baseUrl: `${baseUrl}/${scenario}`,
    apiKey: "chaos-key",
    baseDelayMs: 1,
    maxRetries: 2,
    timeoutMs: 2_000,
    ...overrides,
  });
}

async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried until it succeeds", async () => {
    const domains = await clientAt("ratelimit-a").getDomains();
    expect(domains).toHaveLength(1);
    expect(hitsFor("ratelimit-a")).toHaveLength(3);
  });

  test("429 waits for the Retry-After delay before retrying", async () => {
    await clientAt("ratelimit-gap-a").getDomains();
    const attempts = hitsFor("ratelimit-gap-a");
    expect(attempts).toHaveLength(3);
    const gap = (attempts[1]?.at ?? 0) - (attempts[0]?.at ?? 0);
    expect(gap).toBeGreaterThanOrEqual(500);
  });

  test("a malformed Retry-After falls back to exponential backoff", async () => {
    await clientAt("bogus-retry-after-a", { baseDelayMs: 2 }).getDomains();
    expect(hitsFor("bogus-retry-after-a")).toHaveLength(2);
  });

  test("a huge Retry-After is capped by maxDelayMs", async () => {
    const start = Date.now();
    await clientAt("huge-retry-after-a", { maxDelayMs: 20 }).getDomains();
    expect(Date.now() - start).toBeLessThan(1_000);
  });

  test("exhausted 429 retries surface as ApiError with status 429", async () => {
    const error = await caught(clientAt("always-429-a", { maxRetries: 1 }).getDomains());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "too many" });
    }
    expect(hitsFor("always-429-a")).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried and recovers", async () => {
    const project = await clientAt("flaky-502-a").getProject("p1");
    expect(project.name).toBe("Recovered");
    expect(hitsFor("flaky-502-a")).toHaveLength(3);
  });

  test("503 is retried and recovers", async () => {
    const project = await clientAt("flaky-503-a").getProject("p1");
    expect(project.id).toBe("p1");
    expect(hitsFor("flaky-503-a")).toHaveLength(2);
  });

  test("504 is retried and recovers", async () => {
    const project = await clientAt("flaky-504-a").getProject("p1");
    expect(project.id).toBe("p1");
    expect(hitsFor("flaky-504-a")).toHaveLength(2);
  });

  test("a permanent 503 keeps the raw text body on the ApiError", async () => {
    const error = await caught(clientAt("down-503-a").getProject("p1"));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("unavailable");
    }
    expect(hitsFor("down-503-a")).toHaveLength(3);
  });

  test("non-retryable 401 is attempted exactly once", async () => {
    const error = await caught(clientAt("unauthorized-a", { maxRetries: 3 }).getProject("p1"));
    expect(error instanceof ApiError).toBe(true);
    expect(hitsFor("unauthorized-a")).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server aborts after timeoutMs", async () => {
    const error = await caught(clientAt("hang-a", { timeoutMs: 40, maxRetries: 0 }).getDomains());
    expect(error instanceof Error).toBe(true);
    expect(String(error)).toContain("timed out after 40ms");
  });

  test("a timeout is retried and then fails with the last error", async () => {
    const error = await caught(
      clientAt("hang-b", { timeoutMs: 30, maxRetries: 1, baseDelayMs: 1 }).getDomains()
    );
    expect(error instanceof Error).toBe(true);
    expect(hitsFor("hang-b")).toHaveLength(2);
  });

  test("a caller abort signal cancels the request", async () => {
    const controller = new AbortController();
    const pending = clientAt("hang-c", { timeoutMs: 5_000, maxRetries: 0 }).getDomains({
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 10);
    const error = await caught(pending);
    expect(error instanceof Error).toBe(true);
    expect(String(error)).toContain("aborted");
  });

  test("an already aborted signal never reaches the server", async () => {
    const controller = new AbortController();
    controller.abort();
    const error = await caught(
      clientAt("never-a", { maxRetries: 0 }).getDomains({ signal: controller.signal })
    );
    expect(String(error)).toContain("aborted");
    expect(hitsFor("never-a")).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const error = await caught(clientAt("malformed-ok-a", { maxRetries: 0 }).getProjects());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("a truncated stream body is rejected as malformed", async () => {
    const error = await caught(clientAt("truncated-a", { maxRetries: 0 }).getProjects());
    expect(error instanceof ApiError).toBe(true);
  });

  test("a non-JSON error body is kept as text", async () => {
    const error = await caught(clientAt("malformed-error-a", { maxRetries: 0 }).getProjects());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    const value: unknown = await clientAt("empty-204-a").deleteProject("p1");
    expect(value).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const value: unknown = await clientAt("empty-200-a").getProjects();
    expect(value).toBeUndefined();
  });

  test("a JSON scalar body is returned untouched", async () => {
    expect(await clientAt("count-a").getTaggedImageCount("p1")).toBe(7);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share one in-flight token refresh", async () => {
    let issued = 0;
    const provider = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return `token-${issued}`;
    };
    const shared = clientAt("refresh-single-flight", { tokenProvider: provider });
    const results = await Promise.all([
      shared.getProjects(),
      shared.getProjects(),
      shared.getProjects(),
      shared.getProjects(),
    ]);
    expect(issued).toBe(1);
    expect(results).toHaveLength(4);
    const tokens = hitsFor("refresh-single-flight").map((hit) => hit.headers["training-key"]);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a 401 invalidates the cached token and the next call refreshes it", async () => {
    let issued = 0;
    const provider = async (): Promise<string> => {
      issued += 1;
      return `token-${issued}`;
    };
    const shared = clientAt("oauth-refresh", { tokenProvider: provider, maxRetries: 0 });
    const error = await caught(shared.getProjects());
    expect(error instanceof ApiError).toBe(true);
    const recovered: unknown = await shared.getProjects();
    expect(recovered).toEqual({ ok: true });
    expect(issued).toBe(2);
    const tokens = hitsFor("oauth-refresh").map((hit) => hit.headers["training-key"]);
    expect(tokens).toEqual(["token-1", "token-2"]);
  });

  test("a rejected provider does not cache the failure", async () => {
    let calls = 0;
    const provider = async (): Promise<string> => {
      calls += 1;
      if (calls === 1) throw new Error("provider down");
      return "token-ok";
    };
    const shared = clientAt("refresh-retry-provider", { tokenProvider: provider, maxRetries: 0 });
    const first = await caught(shared.getProjects());
    expect(String(first)).toContain("provider down");
    await shared.getProjects();
    expect(calls).toBe(2);
  });

  test("an explicit apiKey is sent when no provider is configured", async () => {
    await clientAt("plain-a").getProjects();
    expect(hitsFor("plain-a")[0]?.headers["training-key"]).toBe("chaos-key");
  });
});

describe("chaos: MCP surface", () => {
  test("MCP tools report transport failures as error results", async () => {
    const server = createMcpServer(clientAt("down-503-mcp", { maxRetries: 0 }));
    const result = await server.callTool("get_projects", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tools survive a malformed payload", async () => {
    const server = createMcpServer(clientAt("malformed-ok-mcp", { maxRetries: 0 }));
    const result = await server.callTool("get_projects", {});
    expect(result.isError).toBe(true);
  });

  test("MCP delete tools map an empty 204 to an ok result", async () => {
    const server = createMcpServer(clientAt("empty-204-mcp"));
    const result = await server.callTool("delete_project", { projectId: "p1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("MCP validation rejects unsafe identifiers before any request", async () => {
    const server = createMcpServer(clientAt("never-mcp"));
    const result = await server.callTool("delete_project", { projectId: "../etc/passwd" });
    expect(result.isError).toBe(true);
    expect(hitsFor("never-mcp")).toHaveLength(0);
  });
});
