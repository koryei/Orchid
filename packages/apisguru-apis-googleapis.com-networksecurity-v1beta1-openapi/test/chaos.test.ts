import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkSecurityClient,
  type AuthProvider,
  type FetchLike,
  type SetIamPolicyRequest,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const PARENT = "projects/p/locations/global";
const URL_LIST = "projects/p/locations/global/urlLists/a";

type Handler = (request: Request, index: number) => Response | Promise<Response>;

interface MockServer {
  baseUrl: string;
  requests: Request[];
  stop(): void;
}

const running: MockServer[] = [];

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

function startMock(handler: Handler): MockServer {
  const requests: Request[] = [];
  let index = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request) => {
      index += 1;
      requests.push(request.clone());
      return handler(request, index);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      void server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

function jsonBody(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function clientFor(mock: MockServer, options: Record<string, unknown> = {}): NetworkSecurityClient {
  return new NetworkSecurityClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, ...options });
}

describe("chaos: rate limiting", () => {
  test("honours an HTTP-date Retry-After before retrying a 429", async () => {
    const mock = startMock((_request, index) =>
      index === 1
        ? jsonBody({ message: "slow down" }, 429, { "Retry-After": new Date().toUTCString() })
        : jsonBody({ urlLists: [] })
    );
    const result = await clientFor(mock, { maxRetries: 2 }).listUrlLists(PARENT);
    expect(result).toEqual({ urlLists: [] });
    expect(mock.requests).toHaveLength(2);
  });

  test("keeps retrying a persistent 429 and finally raises ApiError with status 429", async () => {
    const mock = startMock(() => jsonBody({ message: "quota" }, 429, { "Retry-After": "0" }));
    const error = await clientFor(mock, { maxRetries: 3 })
      .listUrlLists(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(mock.requests).toHaveLength(4);
  });

  test("ignores a negative Retry-After and falls back to exponential backoff", async () => {
    const mock = startMock((_request, index) =>
      index < 3 ? jsonBody({ message: "slow" }, 429, { "Retry-After": "-5" }) : jsonBody({ urlLists: [] })
    );
    const result = await clientFor(mock, { maxRetries: 3 }).listUrlLists(PARENT);
    expect(result).toEqual({ urlLists: [] });
    expect(mock.requests).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  test("recovers from a 502 bad gateway", async () => {
    const mock = startMock((_request, index) =>
      index === 1 ? jsonBody({ message: "bad gateway" }, 502) : jsonBody({ urlLists: [] })
    );
    await expect(clientFor(mock).listUrlLists(PARENT)).resolves.toEqual({ urlLists: [] });
    expect(mock.requests).toHaveLength(2);
  });

  test("recovers from a 503 service unavailable", async () => {
    const mock = startMock((_request, index) =>
      index === 1 ? jsonBody({ message: "unavailable" }, 503) : jsonBody({ urlLists: [] })
    );
    await expect(clientFor(mock).listUrlLists(PARENT)).resolves.toEqual({ urlLists: [] });
    expect(mock.requests).toHaveLength(2);
  });

  test("recovers from a 504 gateway timeout", async () => {
    const mock = startMock((_request, index) =>
      index === 1 ? jsonBody({ message: "timeout" }, 504) : jsonBody({ urlLists: [] })
    );
    await expect(clientFor(mock).listUrlLists(PARENT)).resolves.toEqual({ urlLists: [] });
    expect(mock.requests).toHaveLength(2);
  });

  test("surfaces a 502 as ApiError once retries are exhausted", async () => {
    const mock = startMock(() => jsonBody({ message: "bad gateway" }, 502));
    const error = await clientFor(mock, { maxRetries: 1 })
      .listUrlLists(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
    }
    expect(mock.requests).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request through the per-attempt timeout", async () => {
    const mock = startMock(
      () => new Promise<Response>((resolve) => setTimeout(() => resolve(jsonBody({ urlLists: [] })), 300))
    );
    const error = await clientFor(mock, { timeoutMs: 20, maxRetries: 0 })
      .listUrlLists(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toMatch(/abort/i);
    }
  });

  test("retries after a timeout and succeeds when the mock recovers", async () => {
    const mock = startMock((_request, index) =>
      index === 1
        ? new Promise<Response>((resolve) => setTimeout(() => resolve(jsonBody({})), 200))
        : jsonBody({ urlLists: [{ name: "lists/a" }] })
    );
    const result = await clientFor(mock, { timeoutMs: 25, maxRetries: 1 }).listUrlLists(PARENT);
    expect(result).toEqual({ urlLists: [{ name: "lists/a" }] });
    expect(mock.requests).toHaveLength(2);
  });

  test("stops retrying when the caller aborts between attempts", async () => {
    const controller = new AbortController();
    const mock = startMock((_request, index) => {
      if (index === 1) {
        controller.abort();
        return jsonBody({ message: "unavailable" }, 503);
      }
      return jsonBody({ urlLists: [] });
    });
    const error = await clientFor(mock, { maxRetries: 3 })
      .listUrlLists(PARENT, {}, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toMatch(/abort/i);
    }
    expect(mock.requests).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const mock = startMock(() => new Response('{"urlLists":[{"name":', { status: 200 }));
    await expect(clientFor(mock, { maxRetries: 0 }).listUrlLists(PARENT)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("returns undefined for an empty 204 No Content response", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    const result = await clientFor(mock).cancelOperation(`${PARENT}/operations/op-1`);
    expect(result).toBeUndefined();
  });

  test("keeps raw error text when an error response is not JSON", async () => {
    const mock = startMock(() => new Response("<html>oops</html>", { status: 500 }));
    const error = await clientFor(mock, { maxRetries: 0 })
      .listUrlLists(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops</html>");
    }
  });
});

describe("chaos: single-flight OAuth refresh", () => {
  test("serves ten concurrent calls from one token request", async () => {
    let issued = 0;
    const auth: AuthProvider = {
      getToken: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "token-1";
      },
    };
    const mock = startMock(() => jsonBody({ urlLists: [] }));
    const client = clientFor(mock, { auth });
    await Promise.all(Array.from({ length: 10 }, () => client.listUrlLists(PARENT)));
    expect(issued).toBe(1);
    expect(mock.requests).toHaveLength(10);
    for (const request of mock.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("retries the token provider after a rejected lookup", async () => {
    let attempts = 0;
    const auth: AuthProvider = {
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint down");
        }
        return "token-recovered";
      },
    };
    const mock = startMock(() => jsonBody({ urlLists: [] }));
    const client = clientFor(mock, { auth, maxRetries: 0 });
    await expect(client.listUrlLists(PARENT)).rejects.toThrow("token endpoint down");
    await expect(client.listUrlLists(PARENT)).resolves.toEqual({ urlLists: [] });
    expect(attempts).toBe(2);
    expect(mock.requests[0]?.headers.get("Authorization")).toBe("Bearer token-recovered");
  });

  test("invalidates the rejected credential exactly once under parallel 401s", async () => {
    let valid = false;
    const invalidated: string[] = [];
    const auth: AuthProvider = {
      getToken: async () => (valid ? "fresh-token" : "stale-token"),
      invalidate: (token: string) => {
        invalidated.push(token);
        valid = true;
      },
    };
    const mock = startMock((request) =>
      request.headers.get("Authorization") === "Bearer fresh-token"
        ? jsonBody({ urlLists: [] })
        : jsonBody({ error: "expired" }, 401)
    );
    const client = clientFor(mock, { auth, maxRetries: 0 });
    const results = await Promise.all([
      client.listUrlLists(PARENT),
      client.listUrlLists(PARENT),
      client.listUrlLists(PARENT),
    ]);
    expect(results).toHaveLength(3);
    expect(invalidated).toEqual(["stale-token"]);
    expect(mock.requests.length).toBeGreaterThanOrEqual(3);
  });

  test("does not retry a 401 when no auth provider is configured", async () => {
    const mock = startMock(() => jsonBody({ error: "unauthorized" }, 401));
    const error = await clientFor(mock, { maxRetries: 3 })
      .listUrlLists(PARENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(mock.requests).toHaveLength(1);
  });
});

describe("chaos: MCP under failure", () => {
  test("reports a retryable outage as an MCP error result", async () => {
    const mock = startMock(() => jsonBody({ message: "unavailable" }, 503));
    const server = createMcpServer(clientFor(mock, { maxRetries: 0 }));
    const result = await server.callTool("list_url_lists", { parent: PARENT });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("reports malformed JSON from the upstream as an MCP error result", async () => {
    const mock = startMock(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(clientFor(mock, { maxRetries: 0 }));
    const result = await server.callTool("get_url_list", { name: URL_LIST });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});

describe("chaos: stateful mock integration", () => {
  test("creates a resource, reads it back and deletes it against a stateful mock", async () => {
    const store = new Map<string, unknown>();
    const mock = startMock(async (request) => {
      const url = new URL(request.url);
      const name = decodeURIComponent(url.pathname.replace("/v1beta1/", ""));
      if (request.method === "POST" && url.pathname.endsWith("/urlLists")) {
        const body = (await request.json()) as Record<string, unknown>;
        const values = body.values as string[] | undefined;
        const created = `${PARENT}/urlLists/${values?.[0] ?? "created"}`;
        store.set(created, body);
        return jsonBody({ name: `operations/create-${store.size}`, done: false });
      }
      if (request.method === "GET") {
        const found = store.get(name);
        return found ? jsonBody(found) : jsonBody({ error: "not found" }, 404);
      }
      if (request.method === "DELETE") {
        return store.delete(name) ? new Response(null, { status: 204 }) : jsonBody({ error: "not found" }, 404);
      }
      return jsonBody({ error: "unsupported" }, 400);
    });
    const client = clientFor(mock);
    await client.createUrlList(PARENT, { values: ["alpha.test"], description: "first" }, { urlListId: "alpha.test" });
    const name = `${PARENT}/urlLists/alpha.test`;
    const fetched = await client.getUrlList(name);
    expect(fetched.description).toBe("first");
    const removed = await client.deleteUrlList(name);
    expect(removed).toBeUndefined();
    const error = await client.getUrlList(name).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(mock.requests).toHaveLength(4);
  });

  test("keeps the request body intact through a retry after a 503", async () => {
    const bodies: string[] = [];
    const mock = startMock(async (request, index) => {
      bodies.push(await request.text());
      if (index === 1) {
        return jsonBody({ message: "unavailable" }, 503);
      }
      return jsonBody({ version: 1, etag: "abc" });
    });
    const policy: SetIamPolicyRequest = { policy: { version: 1, bindings: [{ role: "roles/viewer" }] } };
    const result = await clientFor(mock).setIamPolicy("projects/p", policy);
    expect(result.version).toBe(1);
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toBe(bodies[0]);
    expect(JSON.parse(bodies[1] ?? "{}")).toEqual({ policy: { version: 1, bindings: [{ role: "roles/viewer" }] } });
  });

  test("forwarding through a FetchLike wrapper still retries transient statuses", async () => {
    const mock = startMock((_request, index) =>
      index < 3 ? jsonBody({ message: "boom" }, 503) : jsonBody({ urlLists: [] })
    );
    const seen: number[] = [];
    const wrapper: FetchLike = async (input, init) => {
      seen.push(seen.length + 1);
      const target = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      return fetch(target, init);
    };
    const result = await clientFor(mock, { fetch: wrapper, maxRetries: 3 }).listUrlLists(PARENT);
    expect(result).toEqual({ urlLists: [] });
    expect(seen).toHaveLength(3);
  });
});
