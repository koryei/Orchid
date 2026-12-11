import { describe, expect, test } from "bun:test";
import {
  ApiGatewayV2Client,
  ApiGatewayV2Error,
  type ApiGatewayV2ClientConfig,
  type JsonObject,
  type RequestOptions,
} from "../src/client";
import { TokenManager, type TokenSet } from "../src/auth";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { fillPath } from "../src/url";

const BASE = "https://apigateway.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  at: number;
}

type Reply = Response | Error | Promise<Response>;
type Responder = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

interface Route {
  replies: Reply[];
  fallback: (() => Reply) | undefined;
  calls: number;
}

/**
 * Stateful mock HTTP endpoint: every (method, path) keeps a queue of scripted
 * replies plus its call counter, so tests can assert exact retry sequences and
 * inspect request state across attempts.
 */
class StatefulServer {
  readonly calls: RecordedCall[] = [];
  readonly routes = new Map<string, Route>();
  fetch: Responder;

  constructor() {
    this.fetch = async (input, init) => this.dispatch(input, init);
  }

  route(method: string, path: string, replies: Reply[]): this {
    this.routes.set(`${method} ${path}`, { replies, fallback: undefined, calls: 0 });
    return this;
  }

  routeFallback(method: string, path: string, fallback: () => Reply): this {
    const key = `${method} ${path}`;
    const existing = this.routes.get(key);
    if (existing === undefined) {
      this.routes.set(key, { replies: [], fallback, calls: 0 });
    } else {
      existing.fallback = fallback;
    }
    return this;
  }

  callsTo(method: string, path: string): number {
    return this.routes.get(`${method} ${path}`)?.calls ?? 0;
  }

  private async dispatch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = init?.method ?? "GET";
    const parsed = new URL(url);
    this.calls.push({
      url,
      method,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: Date.now(),
    });
    const route = this.routes.get(`${method} ${parsed.pathname}`);
    if (route === undefined) {
      return new Response(JSON.stringify({ message: "unexpected route" }), { status: 599 });
    }
    route.calls += 1;
    const next = route.replies.shift() ?? route.fallback?.();
    if (next === undefined) {
      throw new Error(`No scripted reply for ${method} ${parsed.pathname}`);
    }
    if (next instanceof Error) {
      throw next;
    }
    return await next;
  }
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status = 204): Response {
  return new Response(null, { status });
}

function raw(text: string, status = 200): Response {
  return new Response(text, { status, headers: { "Content-Type": "application/json" } });
}

function clientFor(
  server: StatefulServer,
  overrides: Partial<ApiGatewayV2ClientConfig> = {}
): ApiGatewayV2Client {
  return new ApiGatewayV2Client({
    fetch: server.fetch as typeof globalThis.fetch,
    baseDelayMs: 1,
    ...overrides,
  });
}

function hangs(signal?: AbortSignal): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("mock never responded")), 50);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("The operation was aborted.", "AbortError"));
    });
  });
}

function hangingServer(): StatefulServer {
  const server = new StatefulServer();
  server.fetch = (_input, init) => hangs(init?.signal ?? undefined);
  return server;
}

function firstCall(server: StatefulServer): RecordedCall {
  const call = server.calls[0];
  if (call === undefined) {
    throw new Error("no recorded call");
  }
  return call;
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours a numeric Retry-After before retrying", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/a1", [
      json({ message: "slow down" }, 429, { "Retry-After": "1" }),
      json({ ApiId: "a1" }),
    ]);
    const client = clientFor(server, { maxRetries: 1 });

    const res = await client.getApi("a1");

    expect(res.ApiId).toBe("a1");
    expect(server.calls).toHaveLength(2);
    expect(server.calls[1]!.at - server.calls[0]!.at).toBeGreaterThanOrEqual(900);
  });

  test("falls back to the base delay when Retry-After is absent", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis", [
      json({ message: "throttled" }, 429),
      json({ Items: [] }),
    ]);
    const client = clientFor(server, { maxRetries: 1, baseDelayMs: 5 });

    const res = await client.getApis();

    expect(res.Items).toEqual([]);
    expect(server.callsTo("GET", "/v2/apis")).toBe(2);
  });

  test("caps adversarial Retry-After values instead of sleeping for hours", async () => {
    const server = new StatefulServer().route("GET", "/v2/vpclinks", [
      json({ message: "quota" }, 429, { "Retry-After": "999999" }),
      json({ Items: [{ VpcLinkId: "v1" }] }),
    ]);
    const client = clientFor(server, { maxRetries: 1 });
    const started = Date.now();

    await client.getVpcLinks();

    expect(Date.now() - started).toBeLessThan(5000);
  });

  test("ignores non-numeric Retry-After headers", async () => {
    const server = new StatefulServer().route("GET", "/v2/domainnames", [
      json({ message: "later" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
      json({ Items: [] }),
    ]);
    const client = clientFor(server, { maxRetries: 1, baseDelayMs: 2 });

    await client.getDomainNames();

    expect(server.callsTo("GET", "/v2/domainnames")).toBe(2);
  });

  test("exhausts retries and surfaces the final 429 body", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/x1", [
      json({ message: "first", __type: "TooManyRequestsException" }, 429, { "Retry-After": "0" }),
      json({ message: "last" }, 429, { "Retry-After": "0" }),
    ]);
    const client = clientFor(server, { maxRetries: 1 });

    let caught: unknown;
    try {
      await client.getApi("x1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiGatewayV2Error);
    expect((caught as ApiGatewayV2Error).status).toBe(429);
    expect(((caught as ApiGatewayV2Error).body as JsonObject).message).toBe("last");
    expect(server.callsTo("GET", "/v2/apis/x1")).toBe(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 then succeeds", async () => {
    const server = new StatefulServer().route("POST", "/v2/apis", [
      new Response("bad gateway", { status: 502 }),
      json({ ApiId: "new" }),
    ]);
    const client = clientFor(server, { maxRetries: 1 });

    const res = await client.createApi({ name: "n", protocolType: "HTTP" });

    expect(res.ApiId).toBe("new");
    expect(server.callsTo("POST", "/v2/apis")).toBe(2);
  });

  test("retries 503 and 504 in sequence", async () => {
    const server = new StatefulServer().route("PATCH", "/v2/apis/a1", [
      new Response("unavailable", { status: 503 }),
      new Response("gateway timeout", { status: 504 }),
      json({ ApiId: "a1", Description: "ok" }),
    ]);
    const client = clientFor(server, { maxRetries: 2 });

    const res = await client.updateApi("a1", { description: "ok" });

    expect(res.Description).toBe("ok");
    expect(server.callsTo("PATCH", "/v2/apis/a1")).toBe(3);
  });

  test("retries a network-level rejection", async () => {
    const server = new StatefulServer().route("DELETE", "/v2/apis/a1", [
      new Error("ECONNRESET"),
      empty(204),
    ]);
    const client = clientFor(server, { maxRetries: 1 });

    await expect(client.deleteApi("a1")).resolves.toBeUndefined();
    expect(server.callsTo("DELETE", "/v2/apis/a1")).toBe(2);
  });

  test("does not retry deterministic 4xx responses", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/missing", [
      json({ message: "gone", __type: "NotFoundException" }, 404),
    ]);
    const client = clientFor(server, { maxRetries: 3 });

    await expect(client.getApi("missing")).rejects.toBeInstanceOf(ApiGatewayV2Error);
    expect(server.callsTo("GET", "/v2/apis/missing")).toBe(1);
  });

  test("stops after the retry budget is exhausted", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/z", [
      new Response("boom-1", { status: 500 }),
      new Response("boom-2", { status: 500 }),
      new Response("boom-3", { status: 500 }),
    ]);
    const client = clientFor(server, { maxRetries: 2 });

    await expect(client.getApi("z")).rejects.toBeInstanceOf(ApiGatewayV2Error);
    expect(server.callsTo("GET", "/v2/apis/z")).toBe(3);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout rejects a hanging request", async () => {
    const client = new ApiGatewayV2Client({
      fetch: hangingServer().fetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(client.getStage("a1", "prod")).rejects.toThrow();
  });

  test("external abort signal cancels in-flight work", async () => {
    const controller = new AbortController();
    const client = new ApiGatewayV2Client({
      fetch: hangingServer().fetch as typeof globalThis.fetch,
      maxRetries: 3,
    });
    const pending = client.getApis({}, { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toThrow();
  });

  test("abort during retry backoff does not revive the request", async () => {
    const controller = new AbortController();
    const server = new StatefulServer().route("GET", "/v2/apis/q", [
      json({ message: "slow" }, 503, { "Retry-After": "1" }),
      json({ ApiId: "q" }),
    ]);
    const client = clientFor(server, { maxRetries: 2 });
    const pending = client.getApi("q", { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);

    await expect(pending).rejects.toThrow();
    expect(server.callsTo("GET", "/v2/apis/q")).toBe(1);
  });

  test("a request-level signal overrides the client-level signal", async () => {
    const clientSignal = new AbortController();
    const requestSignal = new AbortController();
    const server = new StatefulServer().route("GET", "/v2/apis/s1", [json({ ApiId: "s1" })]);
    const client = clientFor(server, { signal: clientSignal.signal });
    clientSignal.abort();

    const res = await client.getApi("s1", { signal: requestSignal.signal });

    expect(res.ApiId).toBe("s1");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON error body is preserved verbatim", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/broken", [
      raw('{"message": "half', 400),
    ]);
    const client = clientFor(server);

    let caught: unknown;
    try {
      await client.getApi("broken");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiGatewayV2Error);
    expect((caught as ApiGatewayV2Error).body).toBe('{"message": "half');
  });

  test("malformed JSON on a 200 response returns the raw text", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/m", [raw("<html>oops</html>")]);
    const client = clientFor(server);

    const res = await client.getApi("m");

    expect(res as unknown).toBe("<html>oops</html>");
  });

  test("empty 204 response resolves to undefined", async () => {
    const server = new StatefulServer().route("DELETE", "/v2/apis/a1/cors", [empty(204)]);
    const client = clientFor(server);

    await expect(client.deleteCorsConfiguration("a1")).resolves.toBeUndefined();
  });

  test("empty 200 body resolves to undefined instead of throwing", async () => {
    const server = new StatefulServer().route("GET", "/v2/tags/arn%3Aaws%3Aapigateway", [
      new Response("", { status: 200 }),
    ]);
    const client = clientFor(server);

    await expect(client.getTags("arn:aws:apigateway")).resolves.toBeUndefined();
  });

  test("CRLF in a header value is rejected rather than injected", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/h", [json({ ApiId: "h" })]);
    const client = clientFor(server, { maxRetries: 0 });

    await expect(
      client.getApi("h", { headers: { "X-Trace": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow();
    expect(server.calls).toHaveLength(0);
  });

  test("prototype-polluting JSON is parsed without touching Object.prototype", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/p", [
      raw('{"__proto__": {"polluted": true}, "ApiId": "p"}'),
    ]);
    const client = clientFor(server);

    const res = await client.getApi("p");

    expect(res.ApiId).toBe("p");
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("path traversal in a path parameter is rejected before the network call", async () => {
    const server = new StatefulServer();
    const client = clientFor(server);

    await expect(client.getApi("../../v2/domainnames")).rejects.toThrow(/Unsafe/);
    expect(server.calls).toHaveLength(0);
  });

  test("empty path parameter is rejected instead of producing a broken URL", () => {
    expect(() => fillPath("/v2/apis/{apiId}", { apiId: "" })).toThrow(/Empty/);
  });
});

describe("chaos: single-flight OAuth token refresh", () => {
  test("concurrent callers share one refresh", async () => {
    const gate = deferred<TokenSet>();
    let fetched = 0;
    const manager = new TokenManager({
      fetchToken: () => {
        fetched += 1;
        return gate.promise;
      },
    });

    const waiters = Array.from({ length: 8 }, () => manager.getToken());
    gate.resolve({ accessToken: "tok-1", expiresInSeconds: 3600 });
    const tokens = await Promise.all(waiters);

    expect(fetched).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["tok-1"]));
    expect(manager.fetchCount).toBe(1);
  });

  test("a cached token is reused without another fetch", async () => {
    let fetched = 0;
    const manager = new TokenManager({
      fetchToken: async () => {
        fetched += 1;
        return { accessToken: `tok-${fetched}`, expiresInSeconds: 3600 };
      },
    });

    expect(await manager.getToken()).toBe("tok-1");
    expect(await manager.getToken()).toBe("tok-1");
    expect(fetched).toBe(1);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempt = 0;
    const manager = new TokenManager({
      fetchToken: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("token endpoint 503");
        }
        return { accessToken: "tok-2", expiresInSeconds: 3600 };
      },
    });

    await expect(manager.getToken()).rejects.toThrow(/503/);
    expect(await manager.getToken()).toBe("tok-2");
    expect(manager.fetchCount).toBe(2);
  });

  test("concurrent callers all observe a failed refresh", async () => {
    let attempts = 0;
    const manager = new TokenManager({
      fetchToken: async () => {
        attempts += 1;
        throw new Error("refresh denied");
      },
    });

    const results = await Promise.allSettled([
      manager.getToken(),
      manager.getToken(),
      manager.getToken(),
    ]);

    expect(attempts).toBe(1);
    expect(results.every((r) => r.status === "rejected")).toBe(true);
  });

  test("invalidate forces exactly one new refresh", async () => {
    let fetched = 0;
    const manager = new TokenManager({
      fetchToken: async () => {
        fetched += 1;
        return { accessToken: `tok-${fetched}`, expiresInSeconds: 3600 };
      },
    });
    const first = await manager.getToken();
    manager.invalidate(first);

    const [a, b] = await Promise.all([manager.getToken(), manager.getToken()]);

    expect(fetched).toBe(2);
    expect(a).toBe("tok-2");
    expect(b).toBe("tok-2");
  });

  test("expired tokens refresh against the injected clock", async () => {
    let now = 1_000_000;
    let fetched = 0;
    const manager = new TokenManager(
      {
        fetchToken: async () => {
          fetched += 1;
          return { accessToken: `tok-${fetched}`, expiresInSeconds: 60 };
        },
      },
      { clock: () => now, expirySkewMs: 0 }
    );

    await manager.getToken();
    now += 61_000;
    expect(await manager.getToken()).toBe("tok-2");
    expect(fetched).toBe(2);
  });

  test("an empty access token from the provider is rejected", async () => {
    const manager = new TokenManager({ fetchToken: async () => ({ accessToken: "" }) });

    await expect(manager.getToken()).rejects.toThrow(/empty access token/);
  });

  test("invalidate ignores a stale token value", async () => {
    let fetched = 0;
    const manager = new TokenManager({
      fetchToken: async () => {
        fetched += 1;
        return { accessToken: `tok-${fetched}`, expiresInSeconds: 3600 };
      },
    });
    const token = await manager.getToken();
    manager.invalidate("other-token");

    expect(await manager.getToken()).toBe(token);
    expect(fetched).toBe(1);
  });
});

describe("chaos: MCP dispatch under hostile input", () => {
  test("every MCP tool exposes a schema and handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(10);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schema validation rejects an oversized identifier before dispatch", async () => {
    const server = new StatefulServer();
    const client = clientFor(server);

    await expect(callTool("GetApi", { apiId: "x".repeat(500) }, client)).rejects.toThrow();
    expect(server.calls).toHaveLength(0);
  });

  test("MCP handler surfaces retry exhaustion as an SDK error", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/a1", [
      new Response("down", { status: 503 }),
      new Response("down", { status: 503 }),
    ]);
    const client = clientFor(server, { maxRetries: 1 });

    await expect(callTool("GetApi", { apiId: "a1" }, client)).rejects.toBeInstanceOf(
      ApiGatewayV2Error
    );
  });

  test("MCP handler returns the parsed payload after a retried 429", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/a1", [
      json({ message: "throttle" }, 429, { "Retry-After": "0" }),
      json({ ApiId: "a1", Name: "recovered" }),
    ]);
    const client = clientFor(server, { maxRetries: 1 });

    const res = await callTool("GetApi", { apiId: "a1" }, client);

    expect((res as JsonObject).Name).toBe("recovered");
  });

  test("unknown tool names are rejected", async () => {
    await expect(callTool("DoesNotExist", {}, clientFor(new StatefulServer()))).rejects.toThrow(
      /Unknown MCP tool/
    );
  });

  test("tool lookup is exact-match and case sensitive", () => {
    expect(findTool("GetApi")?.method).toBe("GET");
    expect(findTool("getapi")).toBeUndefined();
  });

  test("MCP forwards hostile query values without breaking the URL", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis", [json({ Items: [] })]);
    const client = clientFor(server);

    await callTool("GetApis", { nextToken: "a&b=c#d" }, client);

    const url = new URL(firstCall(server).url);
    expect(url.searchParams.get("nextToken")).toBe("a&b=c#d");
  });
});

describe("chaos: stateful recovery sequences", () => {
  test("a 429 then 503 then success sequence converges", async () => {
    const server = new StatefulServer().route("POST", "/v2/apis/a1/stages", [
      json({ message: "throttle" }, 429, { "Retry-After": "0" }),
      new Response("unavailable", { status: 503 }),
      json({ StageName: "prod" }),
    ]);
    const client = clientFor(server, { maxRetries: 2 });

    const res = await client.createStage("a1", { stageName: "prod" });

    expect(res.StageName).toBe("prod");
    expect(server.callsTo("POST", "/v2/apis/a1/stages")).toBe(3);
  });

  test("every retry re-sends the same method and body", async () => {
    const server = new StatefulServer().route("PATCH", "/v2/apis/a1/models/m1", [
      new Response("down", { status: 502 }),
      json({ ModelId: "m1" }),
    ]);
    const client = clientFor(server, { maxRetries: 1 });

    await client.updateModel("a1", "m1", { description: "x" });

    const [first, second] = server.calls;
    expect(first?.method).toBe("PATCH");
    expect(second?.method).toBe("PATCH");
    expect(second?.body).toBe(first?.body);
  });

  test("request option headers survive across retries", async () => {
    const server = new StatefulServer().route("GET", "/v2/apis/a1", [
      new Response("down", { status: 503 }),
      json({ ApiId: "a1" }),
    ]);
    const client = clientFor(server, { maxRetries: 1 });
    const options: RequestOptions = { headers: { "X-Request-Id": "rid-1" } };

    await client.getApi("a1", options);

    for (const call of server.calls) {
      expect(call.headers.get("X-Request-Id")).toBe("rid-1");
    }
  });

  test("pagination state advances deterministically through a chaos window", async () => {
    const server = new StatefulServer()
      .route("GET", "/v2/apis", [
        json({ Items: [{ ApiId: "1" }], NextToken: "t2" }),
        new Response("down", { status: 503 }),
        json({ Items: [{ ApiId: "2" }] }),
      ])
      .routeFallback("GET", "/v2/apis", () => json({ Items: [] }));
    const client = clientFor(server, { maxRetries: 1 });

    const first = await client.getApis();
    const second = await client.getApis({ nextToken: first.NextToken ?? "" });

    expect(first.NextToken).toBe("t2");
    expect(second.Items).toEqual([{ ApiId: "2" }]);
    expect(server.calls).toHaveLength(3);
  });
});

describe("chaos: origin locking", () => {
  test("the client is locked to the service origin", () => {
    const client = clientFor(new StatefulServer());
    expect(new URL(client.buildUrl("/v2/apis")).origin).toBe(BASE);
    expect(() => client.buildUrl("//evil.example.com/v2/apis")).toThrow(/foreign origin/);
  });
});
