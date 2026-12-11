import { describe, expect, test } from "bun:test";
import {
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  ThingsGraphApiError,
  ThingsGraphClient,
  appendQuery,
  backoffMs,
  createClient,
  errorCode,
  parseBody,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";
import { OAuthTokenManager, createOAuthFetch } from "../src/oauth";

const BASE = "https://iotthingsgraph.us-east-1.amazonaws.com";
const DEVICE_URN = "urn:tdm:us-east-1/123456789012/default:device:LightBulb";
const RESOURCE_ARN = "arn:aws:iotthingsgraph:us-east-1:123456789012:deployment/abc";

/** One request as seen by the stateful mock. */
interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  authorization: string | null;
}

type Responder = (call: RecordedCall, attempt: number) => Response | Promise<Response>;

/**
 * Stateful mock transport: records every call, counts attempts and honours the
 * abort signal the way a real fetch does.
 */
function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : (input as Request).url;
    const headers = new Headers(init?.headers);
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    };
    calls.push(call);
    if (init?.signal?.aborted === true) {
      throw new Error("aborted");
    }
    return responder(call, calls.length);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

function empty(status = 204): Response {
  return new Response(null, { status });
}

function raw(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function at(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function sentBody(call: RecordedCall): JsonObject {
  return JSON.parse(call.body ?? "{}") as JsonObject;
}

/** Fetch that rejects as soon as the abort signal fires, like a real socket. */
function abortableFetch(): typeof globalThis.fetch {
  const impl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === undefined || signal === null) {
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
  return impl as typeof globalThis.fetch;
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with numeric Retry-After backs off then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1
        ? json({ __type: "ThrottlingException", message: "slow down" }, 429, {
            "Retry-After": "0",
          })
        : json({ descriptions: [{ id: DEVICE_URN }] })
    );
    const client = new ThingsGraphClient({ fetch, maxRetries: 2 });

    const res = await client.getEntities({ ids: [DEVICE_URN] });

    expect(res.descriptions?.[0]?.id).toBe(DEVICE_URN);
    expect(calls).toHaveLength(2);
  });

  test("429 exhausting retries surfaces ThrottlingException with status 429", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "com.amazonaws#ThrottlingException", message: "quota" }, 429, {
        "Retry-After": "0",
      })
    );
    const client = new ThingsGraphClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.searchThings({ entityId: DEVICE_URN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ThingsGraphApiError);
    const apiError = caught as ThingsGraphApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.code).toBe("ThrottlingException");
    expect(calls).toHaveLength(3);
  });

  test("Retry-After as an HTTP date is honoured and capped by maxRetryDelayMs", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    const header = "Wed, 21 Oct 2015 07:28:30 GMT";
    expect(backoffMs(0, 50, header, 2000, now)).toBe(2000);
    expect(backoffMs(0, 50, header, 60_000, now)).toBe(30_000);
  });

  test("garbage or empty Retry-After falls back to linear backoff", () => {
    expect(backoffMs(0, 50, "not-a-date")).toBe(50);
    expect(backoffMs(2, 50, "")).toBe(150);
    expect(backoffMs(1, 50, null)).toBe(100);
    expect(backoffMs(0, 50, "0")).toBe(0);
    expect(backoffMs(0, 50, "1.5", 10_000)).toBe(1500);
  });

  test("502 then 503 then success retries through transient outages", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt === 1) {
        return raw("bad gateway", 502);
      }
      if (attempt === 2) {
        return raw("unavailable", 503);
      }
      return json({ summaries: [{ id: DEVICE_URN }] });
    });
    const client = new ThingsGraphClient({ fetch, maxRetries: 3 });

    const res = await client.searchFlowTemplates({});

    expect(res.summaries?.[0]?.id).toBe(DEVICE_URN);
    expect(calls).toHaveLength(3);
  });

  test("504 gateway timeout is retried and then reported", async () => {
    const { fetch, calls } = mockFetch(() => raw("timeout", 504));
    const client = new ThingsGraphClient({ fetch, maxRetries: 1 });

    await expect(client.describeNamespace()).rejects.toBeInstanceOf(ThingsGraphApiError);
    expect(calls).toHaveLength(2);
  });

  test("500 is retried but 404 is not", async () => {
    const server = mockFetch((_call, attempt) =>
      attempt === 1 ? raw("boom", 500) : json({ namespaceName: "default" })
    );
    const client = new ThingsGraphClient({ fetch: server.fetch, maxRetries: 2 });
    const res = await client.describeNamespace();
    expect(res.namespaceName).toBe("default");
    expect(server.calls).toHaveLength(2);

    const missing = mockFetch(() => json({ __type: "ResourceNotFoundException" }, 404));
    const client2 = new ThingsGraphClient({ fetch: missing.fetch, maxRetries: 3 });
    await expect(client2.getFlowTemplate({ id: DEVICE_URN })).rejects.toBeInstanceOf(
      ThingsGraphApiError
    );
    expect(missing.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout aborts a hung request", async () => {
    const client = new ThingsGraphClient({
      fetch: abortableFetch(),
      timeoutMs: 1,
      maxRetries: 0,
    });

    await expect(client.uploadEntityDefinitions({})).rejects.toThrow();
  });

  test("timeout is retried before giving up when maxRetries > 0", async () => {
    let attempts = 0;
    const impl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    };
    const client = new ThingsGraphClient({
      fetch: impl as typeof globalThis.fetch,
      timeoutMs: 1,
      maxRetries: 2,
    });

    await expect(client.getUploadStatus({ uploadId: "u-1" })).rejects.toThrow();
    expect(attempts).toBe(3);
  });

  test("external abort before dispatch still rejects without retrying", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ThingsGraphClient({ fetch, maxRetries: 2, signal: controller.signal });

    await expect(client.deleteNamespace()).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("abort during a backoff sleep stops retrying immediately", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => {
      controller.abort();
      return json({ __type: "ThrottlingException" }, 429, { "Retry-After": "30" });
    });
    const client = new ThingsGraphClient({ fetch, maxRetries: 3, maxRetryDelayMs: 30_000 });

    const started = Date.now();
    await expect(
      client.searchSystemInstances({}, { signal: controller.signal })
    ).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(calls).toHaveLength(1);
  });

  test("per-request signal overrides the client-wide signal", async () => {
    const clientWide = new AbortController();
    const perRequest = new AbortController();
    perRequest.abort();
    const { fetch, calls } = mockFetch(() => json({ things: [] }));
    const client = new ThingsGraphClient({
      fetch,
      maxRetries: 0,
      signal: clientWide.signal,
    });

    await expect(
      client.searchThings({ entityId: DEVICE_URN }, { signal: perRequest.signal })
    ).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON error body is kept as raw text", async () => {
    const { fetch } = mockFetch(() => raw("{not json", 400));
    const client = new ThingsGraphClient({ fetch });

    let caught: unknown;
    try {
      await client.tagResource({ resourceArn: RESOURCE_ARN, tags: [] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ThingsGraphApiError);
    const apiError = caught as ThingsGraphApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toBe("{not json");
    expect(apiError.code).toBeUndefined();
  });

  test("truncated JSON success body does not throw and is returned verbatim", async () => {
    const { fetch } = mockFetch(() => raw('{"things":[{"thingName":"bulb-1"'));
    const client = new ThingsGraphClient({ fetch });

    const res = await client.searchThings({ entityId: DEVICE_URN });

    expect(res as unknown).toBe('{"things":[{"thingName":"bulb-1"');
  });

  test("204 No Content resolves to an empty object", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const client = new ThingsGraphClient({ fetch });

    const res = await client.untagResource({ resourceArn: RESOURCE_ARN, tagKeys: ["team"] });

    expect(res).toEqual({});
  });

  test("200 with an empty body resolves to an empty object", async () => {
    const { fetch } = mockFetch(() => raw("", 200));
    const client = new ThingsGraphClient({ fetch });

    expect(await client.deleteFlowTemplate({ id: DEVICE_URN })).toEqual({});
  });

  test("JSON null body is preserved instead of being coerced", async () => {
    const { fetch } = mockFetch(() => raw("null", 200));
    const client = new ThingsGraphClient({ fetch });

    expect(await client.deleteSystemTemplate({ id: DEVICE_URN })).toBeNull();
  });

  test("parseBody and errorCode handle edge shapes", () => {
    expect(parseBody("   ")).toEqual({});
    expect(parseBody('{"a":1}')).toEqual({ a: 1 });
    expect(parseBody("plain")).toBe("plain");
    expect(errorCode({ __type: "a#b#Code" })).toBe("b#Code");
    expect(errorCode({ __type: "Bare" })).toBe("Bare");
    expect(errorCode({ __type: 7 })).toBeUndefined();
    expect(errorCode("text")).toBeUndefined();
    expect(errorCode(null)).toBeUndefined();
  });

  test("pagination params survive a path that already has a query", () => {
    const path = appendQuery("/?existing=1#X-Amz-Target=Op", { nextToken: "a b", maxResults: 2 });
    const url = new URL(`https://example.com${path}`);
    expect(url.searchParams.get("existing")).toBe("1");
    expect(url.searchParams.get("nextToken")).toBe("a b");
    expect(url.searchParams.get("maxResults")).toBe("2");
    expect(url.hash).toBe("#X-Amz-Target=Op");
  });
});

describe("chaos: OAuth single-flight refresh races", () => {
  test("concurrent getToken calls perform exactly one refresh", async () => {
    let refreshes = 0;
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const manager = new OAuthTokenManager({
      refresh: async () => {
        refreshes += 1;
        await gate;
        return `token-${refreshes}`;
      },
    });

    const pending = Array.from({ length: 8 }, () => manager.getToken());
    expect(manager.refreshing).toBe(true);
    release();
    const tokens = await Promise.all(pending);

    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
    expect(manager.refreshing).toBe(false);
  });

  test("cached token is reused until it expires, then refreshed once", async () => {
    let clock = 0;
    let refreshes = 0;
    const manager = new OAuthTokenManager({
      ttlMs: 1000,
      now: () => clock,
      refresh: async () => {
        refreshes += 1;
        return `t-${refreshes}`;
      },
    });

    expect(await manager.getToken()).toBe("t-1");
    clock = 500;
    expect(await manager.getToken()).toBe("t-1");
    expect(refreshes).toBe(1);
    clock = 1500;
    expect(await manager.getToken()).toBe("t-2");
    expect(refreshes).toBe(2);
  });

  test("expiry skew refreshes before the token actually expires", async () => {
    let clock = 0;
    let refreshes = 0;
    const manager = new OAuthTokenManager({
      ttlMs: 1000,
      expiresSkewMs: 400,
      now: () => clock,
      refresh: async () => {
        refreshes += 1;
        return `t-${refreshes}`;
      },
    });

    await manager.getToken();
    clock = 500;
    expect(await manager.getToken()).toBe("t-1");
    expect(refreshes).toBe(1);
    clock = 650;
    expect(await manager.getToken()).toBe("t-2");
    expect(refreshes).toBe(2);
  });

  test("invalidate only clears the token it is given", async () => {
    let refreshes = 0;
    const manager = new OAuthTokenManager({
      refresh: async () => {
        refreshes += 1;
        return `t-${refreshes}`;
      },
    });

    const first = await manager.getToken();
    const second = await manager.getToken({ force: true });
    expect(second).toBe("t-2");
    expect(manager.invalidate(first)).toBe(false);
    expect(manager.peek()).toBe("t-2");
    expect(manager.invalidate(second)).toBe(true);
    expect(manager.peek()).toBeNull();
    expect(manager.invalidate()).toBe(false);
  });

  test("a failed refresh is retried by the next caller", async () => {
    let refreshes = 0;
    const manager = new OAuthTokenManager({
      refresh: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("refresh unavailable");
        }
        return "t-ok";
      },
    });

    await expect(manager.getToken()).rejects.toThrow("refresh unavailable");
    expect(manager.refreshing).toBe(false);
    expect(await manager.getToken()).toBe("t-ok");
    expect(refreshes).toBe(2);
  });
});

describe("chaos: OAuth fetch wrapper", () => {
  test("concurrent 401s trigger a single refresh and every request is replayed", async () => {
    let refreshes = 0;
    const tokens = new OAuthTokenManager({
      refresh: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const seen: string[] = [];
    const base = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      if (auth === "Bearer token-1") {
        return json({ __type: "Unauthorized" }, 401);
      }
      return json({ things: [] });
    }) as typeof globalThis.fetch;
    const fetch = createOAuthFetch({ tokens, fetch: base });

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => fetch(`${BASE}/#X-Amz-Target=Op`))
    );

    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(refreshes).toBe(2);
    expect(seen.filter((auth) => auth === "Bearer token-1")).toHaveLength(5);
  });

  test("401 replay is bounded and surfaces the final 401", async () => {
    const tokens = new OAuthTokenManager({ refresh: async () => "always-stale" });
    let calls = 0;
    const base = (async (
      _input: RequestInfo | URL,
      _init?: RequestInit
    ): Promise<Response> => {
      calls += 1;
      return json({ __type: "Unauthorized" }, 401);
    }) as typeof globalThis.fetch;
    const fetch = createOAuthFetch({ tokens, fetch: base, maxAuthRetries: 1 });

    const response = await fetch(`${BASE}/`);

    expect(response.status).toBe(401);
    expect(calls).toBe(2);
  });

  test("custom header name and scheme are applied", async () => {
    const tokens = new OAuthTokenManager({ refresh: async () => "abc" });
    const seen: Array<string | null> = [];
    const base = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      seen.push(new Headers(init?.headers).get("X-Api-Key"));
      return json({});
    }) as typeof globalThis.fetch;
    const fetch = createOAuthFetch({ tokens, fetch: base, headerName: "X-Api-Key", scheme: "" });

    await fetch(`${BASE}/`);

    expect(seen).toEqual(["abc"]);
  });

  test("OAuth fetch plugs into the client and recovers from a 401", async () => {
    let refreshes = 0;
    const tokens = new OAuthTokenManager({
      refresh: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const base = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer token-1") {
        return json({ __type: "Unauthorized" }, 401);
      }
      return json({ things: [{ thingName: "bulb-1" }] });
    }) as typeof globalThis.fetch;
    const client = new ThingsGraphClient({
      fetch: createOAuthFetch({ tokens, fetch: base }),
      maxRetries: 0,
    });

    const res = await client.searchThings({ entityId: DEVICE_URN });

    expect(res.things?.[0]?.thingName).toBe("bulb-1");
    expect(refreshes).toBe(2);
  });

  test("client refreshAuthorization hook retries once after a 401", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((call) => {
      if (call.authorization === null || call.authorization === "Bearer stale") {
        return json({ __type: "Unauthorized" }, 401);
      }
      return json({ namespaceName: "default" });
    });
    const client = new ThingsGraphClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: "Bearer stale" },
      refreshAuthorization: async () => {
        refreshes += 1;
        return "Bearer fresh";
      },
    });

    const res = await client.describeNamespace();

    expect(res.namespaceName).toBe("default");
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
    expect(at(calls, 1).authorization).toBe("Bearer fresh");
  });

  test("client reports a 401 when no refresh hook is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "Unauthorized" }, 401));
    const client = new ThingsGraphClient({ fetch, maxRetries: 2 });

    await expect(client.describeNamespace()).rejects.toBeInstanceOf(ThingsGraphApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: stateful mock dispatch across the whole surface", () => {
  test("every operation resolves to its own unique X-Amz-Target", () => {
    const client = createClient();
    const targets = OPERATION_IDS.map((operationId) => {
      const url = new URL(client.buildUrl(client.operationPath(operationId)));
      expect(url.origin).toBe(BASE);
      return url.hash.slice("#X-Amz-Target=".length);
    });

    expect(targets).toHaveLength(35);
    expect(new Set(targets).size).toBe(35);
    expect(targets).toEqual(OPERATION_IDS.map((id) => `${SERVICE_TARGET_PREFIX}.${id}`));
  });

  test("stateful pagination walks a multi-page listing to completion", async () => {
    const pages: Array<{ summaries: Array<{ id: string }>; nextToken?: string }> = [
      { summaries: [{ id: "s-1" }], nextToken: "p2" },
      { summaries: [{ id: "s-2" }], nextToken: "p3" },
      { summaries: [{ id: "s-3" }] },
    ];
    const seenTokens: Array<string | null> = [];
    const { fetch, calls } = mockFetch((call) => {
      const url = new URL(call.url);
      const token = url.searchParams.get("nextToken");
      seenTokens.push(token);
      const index = token === null ? 0 : Number(token.slice(1)) - 1;
      return json(pages[index] ?? {});
    });
    const client = new ThingsGraphClient({ fetch });

    const collected: string[] = [];
    let nextToken: string | undefined;
    for (;;) {
      const page = await client.searchSystemTemplates(
        nextToken === undefined ? {} : { nextToken }
      );
      for (const summary of page.summaries ?? []) {
        collected.push(summary.id ?? "");
      }
      nextToken = page.nextToken;
      if (nextToken === undefined) {
        break;
      }
    }

    expect(collected).toEqual(["s-1", "s-2", "s-3"]);
    expect(seenTokens).toEqual([null, "p2", "p3"]);
    expect(calls).toHaveLength(3);
  });

  test("MCP tool dispatch survives a throttled first attempt", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1
        ? json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0" })
        : json({ descriptions: [{ id: DEVICE_URN, type: "DEVICE" }] })
    );
    const client = new ThingsGraphClient({ fetch, maxRetries: 2 });

    const res = (await callTool("GetEntities", { ids: [DEVICE_URN] }, client)) as {
      descriptions?: Array<{ type?: string }>;
    };

    expect(res.descriptions?.[0]?.type).toBe("DEVICE");
    expect(calls).toHaveLength(2);
    expect(at(calls, 0).headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
  });

  test("MCP handler propagates API errors with their code", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad urn" }, 400)
    );
    const client = new ThingsGraphClient({ fetch });

    let caught: unknown;
    try {
      await callTool("GetFlowTemplate", { id: DEVICE_URN }, client);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ThingsGraphApiError);
    expect((caught as ThingsGraphApiError).code).toBe("InvalidRequestException");
  });

  test("concurrent mixed operations keep separate targets and bodies", async () => {
    const { fetch, calls } = mockFetch((call) => json({ echo: sentBody(call).id ?? null }));
    const client = new ThingsGraphClient({ fetch });

    const results = await Promise.all([
      client.getFlowTemplate({ id: "a" }),
      client.getSystemTemplate({ id: "b" }),
      client.getSystemInstance({ id: "c" }),
    ]);

    expect(results.map((r) => r.echo)).toEqual(["a", "b", "c"]);
    expect(calls.map((c) => c.headers.get("X-Amz-Target"))).toEqual([
      "IotThingsGraphFrontEndService.GetFlowTemplate",
      "IotThingsGraphFrontEndService.GetSystemTemplate",
      "IotThingsGraphFrontEndService.GetSystemInstance",
    ]);
  });

  test("all 35 SDK endpoints are unique POST targets mirrored by MCP tools", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(35);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
  });

  test("foreign-origin paths are rejected before any request", () => {
    const client = createClient();
    expect(() => client.buildUrl("https://evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("//evil.example.com")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("http:/evil.example.com")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Op")).toBe(`${BASE}/#X-Amz-Target=Op`);
  });
});
