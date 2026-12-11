import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, parseRetryAfter, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { OAuthTokenManager, createOAuthFetch, type TokenSource } from "../src/oauth";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface Mock {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): Mock {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("429 rate limit chaos", () => {
  test("honours a delta-seconds Retry-After header before retrying", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json([{ policyId: "p" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicies()).resolves.toEqual([{ policyId: "p" }]);
    expect(calls).toHaveLength(2);
  });

  test("falls back to exponential base delay for an unparseable Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "not-a-date" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStatus()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("caps a hostile Retry-After value with maxDelayMs", async () => {
    const started = Date.now();
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "3600" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, maxDelayMs: 5 });
    await expect(client.getStatus()).resolves.toEqual({ ok: true });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("surfaces an ApiError when 429 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "slow" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow" });
    }
    expect(calls).toHaveLength(3);
  });

  test("parseRetryAfter understands HTTP-date values", () => {
    const future = new Date(Date.now() + 5_000).toUTCString();
    const parsed = parseRetryAfter(future);
    expect(parsed).not.toBeNull();
    expect((parsed ?? 0) > 0).toBe(true);
    expect(parseRetryAfter("7")).toBe(7000);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("garbage")).toBeNull();
  });
});

describe("transient outage chaos", () => {
  test("retries a 502 and succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json({ version: "0.1.20" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.versionCheck()).resolves.toEqual({ version: "0.1.20" });
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json([{ feed: "nvd" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSystemFeeds()).resolves.toEqual([{ feed: "nvd" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries a 504 and succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "timeout" }, 504) : json({ status: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getServiceDetail()).resolves.toEqual({ status: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces the final 503 body after retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSystemFeeds().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("retries a network failure and then succeeds", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ recovered: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStatus()).resolves.toEqual({ recovered: true });
    expect(attempt).toBe(2);
  });

  test("rethrows the network error once retries are exhausted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("ECONNREFUSED");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getStatus()).rejects.toThrow("ECONNREFUSED");
  });
});

describe("abort and timeout chaos", () => {
  test("aborts a hung request through the per-attempt timeout", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(Object.assign(new Error("aborted by timeout"), { name: "AbortError" }));
        });
      });
    const client = new OrchidClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getStatus()).rejects.toThrow("aborted by timeout");
  });

  test("does not start a request when the caller signal is already aborted", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const controller = new AbortController();
    controller.abort();
    const error = await client.ping({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(calls).toHaveLength(0);
  });

  test("stops retrying when the caller aborts mid-flight", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 5, baseDelayMs: 1 });
    await expect(client.getStatus({ signal: controller.signal })).rejects.toThrow("caller aborted");
  });
});

describe("malformed and empty payload chaos", () => {
  test("returns the raw text for malformed JSON", async () => {
    const { fetch } = mockFetch(() => new Response("not-json{", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.ping()).resolves.toBe("not-json{");
  });

  test("returns undefined for an empty 204 response", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.healthCheck()).resolves.toBeUndefined();
  });

  test("keeps the raw body for a non-JSON error response", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>oops</html>");
    }
  });
});

describe("OAuth refresh race chaos", () => {
  function slowSource(token = "t1"): TokenSource & { refreshes: number; current: string } {
    const state = {
      current: token,
      refreshes: 0,
      getToken: (): string => state.current,
      refreshToken: async (): Promise<string> => {
        state.refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        state.current = `t${state.refreshes + 1}`;
        return state.current;
      },
    };
    return state;
  }

  test("collapses concurrent refreshes into a single flight", async () => {
    const source = slowSource();
    const manager = new OAuthTokenManager(source);
    const results = await Promise.all(Array.from({ length: 25 }, () => manager.refresh()));
    expect(source.refreshes).toBe(1);
    expect(manager.refreshAttempts).toBe(1);
    expect(new Set(results).size).toBe(1);
  });

  test("allows a retry after a failed refresh", async () => {
    let attempts = 0;
    const manager = new OAuthTokenManager({
      getToken: () => "stale",
      refreshToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("rotation failed");
        }
        return "fresh";
      },
    });
    await expect(manager.refresh()).rejects.toThrow("rotation failed");
    await expect(manager.refresh()).resolves.toBe("fresh");
    expect(attempts).toBe(2);
    expect(manager.currentToken).toBe("fresh");
  });

  test("skips a refresh when the token already rotated", async () => {
    const source = slowSource();
    const manager = new OAuthTokenManager(source);
    manager.setToken("already-new");
    await expect(manager.refreshIfStale("old")).resolves.toBe("already-new");
    expect(source.refreshes).toBe(0);
  });

  test("caches the token returned by the source", async () => {
    let reads = 0;
    const manager = new OAuthTokenManager({
      getToken: () => {
        reads += 1;
        return "cached";
      },
      refreshToken: async () => "unused",
    });
    await expect(manager.getToken()).resolves.toBe("cached");
    await expect(manager.getToken()).resolves.toBe("cached");
    expect(reads).toBe(1);
  });

  test("oauth fetch injects the token and retries once after a 401", async () => {
    const seen: (string | null)[] = [];
    const inner: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return seen.length === 1 ? json({ message: "expired" }, 401) : json({ ok: true });
    };
    const source = slowSource("old");
    const manager = new OAuthTokenManager(source);
    const oauthFetch = createOAuthFetch(manager, inner);
    const response = await oauthFetch("https://engine.test/v1/status", { method: "GET" });
    expect(response.status).toBe(200);
    expect(seen[0]).toBe("Bearer old");
    expect(seen[1]).toBe("Bearer t2");
    expect(source.refreshes).toBe(1);
  });

  test("oauth fetch retries only once for concurrent 401 responses", async () => {
    const source = slowSource("old");
    const manager = new OAuthTokenManager(source);
    const inner: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization");
      return header === "Bearer old" ? json({ message: "expired" }, 401) : json({ ok: true });
    };
    const oauthFetch = createOAuthFetch(manager, inner);
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => oauthFetch("https://engine.test/v1/user", { method: "GET" }))
    );
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(source.refreshes).toBe(1);
  });

  test("oauth fetch leaves non-401 responses untouched", async () => {
    const source = slowSource("old");
    const manager = new OAuthTokenManager(source);
    const inner: FetchLike = async () => json({ message: "conflict" }, 409);
    const response = await createOAuthFetch(manager, inner)("https://engine.test/v1/user", { method: "GET" });
    expect(response.status).toBe(409);
    expect(source.refreshes).toBe(0);
  });
});

describe("hostile input chaos", () => {
  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.getStatus()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/images/{imageDigest}", { imageDigest: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/images/{imageDigest}", { imageDigest: "a/b" })).toThrow("Unsafe path parameter");
  });

  test("never writes __proto__ query parameters onto Object.prototype", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const query = Object.fromEntries([["__proto__", "polluted"]]);
    const url = client.buildUrl("/query/vulnerabilities", undefined, query);
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("blocks cross-origin base URLs", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/status")).toThrow("Unsupported protocol");
  });

  test("encodes the oauth token form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "jwt" }));
    const client = new OrchidClient({ fetch });
    await client.getOauthToken({ username: "admin", password: "p@ss", grant_type: "password" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("username")).toBe("admin");
    expect(body.get("password")).toBe("p@ss");
    expect(body.get("grant_type")).toBe("password");
  });
});

describe("MCP dispatch under chaos", () => {
  test("reports a 503 as an error result", async () => {
    const { fetch } = mockFetch(() => json({ message: "down" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("list_policies", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("rejects unknown input keys through the strict schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_status");
    if (!tool) {
      throw new Error("get_status tool missing");
    }
    expect(tool.inputSchema.safeParse({ surprise: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({}).success).toBe(true);
  });

  test("encodes path parameters when dispatching a tool", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_image", { imageDigest: "sha256:abc" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/images/sha256%3Aabc");
  });

  test("forwards a JSON body and query flags from a tool call", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "add_image");
    if (!tool) {
      throw new Error("add_image tool missing");
    }
    const result = await tool.handler({ body: { tag: "alpine:3" }, query: { force: true } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tag: "alpine:3" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("true");
  });

  test("routes the account scope into the x-anchore-account header", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("list_images", { account: "team-a" });
    expect(calls[0]?.headers.get("x-anchore-account")).toBe("team-a");
  });

  test("returns a tool error for a missing required path parameter", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("get_image", {});
    expect(result.isError).toBe(true);
  });

  test("every tool has a handler and a parseable schema", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });
});

describe("OpenAPI parity", () => {
  test("SDK and MCP cover every operation in the validated spec", () => {
    const specPath = join(import.meta.dir, "../../../specs/valid/apisguru-apis-anchore.io-0.1.20-openapi.json");
    const spec = JSON.parse(readFileSync(specPath, "utf8")) as { paths?: Record<string, Record<string, unknown>> };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [path, ops] of Object.entries(spec.paths ?? {})) {
      for (const method of methods) {
        if (ops && typeof ops[method] === "object") {
          expected.push(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    const sdk = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    const mcp = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected.length).toBeGreaterThan(0);
    expect([...sdk].sort()).toEqual([...expected].sort());
    expect([...mcp].sort()).toEqual([...expected].sort());
  });
});
