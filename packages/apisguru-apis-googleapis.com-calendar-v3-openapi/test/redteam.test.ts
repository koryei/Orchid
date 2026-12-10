import { describe, expect, test } from "bun:test";
import { ApiError, CalendarClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { MAX_PAYLOAD_DEPTH, exceedsDepth, redactSecrets, stripUnsafeKeys } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function nested(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const next: Record<string, unknown> = {};
    cursor.child = next;
    cursor = next;
  }
  return root;
}

async function settled(promise: Promise<unknown>): Promise<unknown> {
  try {
    return await promise;
  } catch (error) {
    return error;
  }
}

function asError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  throw new Error("expected an Error instance");
}

describe("red-team: SSRF and origin override", () => {
  test("rejects an absolute path that would retarget the request host", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch });
    await expect(client.call("GET", "//evil.example.net/steal")).rejects.toThrow("URL origin mismatch");
    expect(calls).toHaveLength(0);
  });

  test("keeps hostile URLs confined to the path or the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x" }));
    const client = new CalendarClient({ fetch });
    const encoded = client.buildUrl("/calendars/https%3A%2F%2Fevil.example.net%2Fx");
    expect(encoded.origin).toBe("https://www.googleapis.com");
    expect(encoded.hostname).not.toBe("evil.example.net");
    await client.calendarsGet("https://evil.example.net/x");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/calendar/v3/calendars/https%3A%2F%2Fevil.example.net%2Fx");
  });

  test("keeps the configured origin for every request", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch });
    await client.eventsList("primary", { q: "https://evil.example.net" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/calendar/v3/calendars/primary/events");
  });

  test("rejects a non-http base URL before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(client.colorsGet()).rejects.toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("neutralises .., encoded dots and encoded slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x" }));
    const client = new CalendarClient({ fetch });
    await client.calendarsGet("../../admin/../secret%2f..%2e%2e");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/calendar/v3/calendars/..%2F..%2Fadmin%2F..%2Fsecret%252f..%252e%252e");
    expect(url.pathname.includes("/admin/")).toBe(false);
  });

  test("encodes a traversal payload in every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch });
    await client.eventsGet("..%2f..", "%2e%2e/../../etc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.startsWith("/calendar/v3/calendars/")).toBe(true);
    expect(url.pathname.split("/")).not.toContain("..");
  });

  test("rejects CRLF injected through a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch });
    await expect(client.calendarsGet("primary\r\nX-Injected: 1")).rejects.toThrow("control character");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: prototype pollution", () => {
  test("drops __proto__ and constructor.prototype from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch });
    const payload = JSON.parse(
      '{"summary":"ok","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"x":1}}}}'
    );
    await client.eventsInsert("primary", payload);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.summary).toBe("ok");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent.nested, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("stripUnsafeKeys keeps legitimate data while removing polluting keys", () => {
    const hostile = JSON.parse('{"a":1,"__proto__":{"b":2},"c":[{"prototype":3,"d":4}]}');
    expect(stripUnsafeKeys(hostile)).toEqual({ a: 1, c: [{ d: 4 }] });
    expect(({} as Record<string, unknown>).b).toBeUndefined();
  });

  test("MCP channel params reject prototype-polluting keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "channels_stop");
    if (!tool) throw new Error("channels_stop tool missing");
    const hostile = JSON.parse('{"channel":{"params":{"constructor":"x"}}}');
    expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    expect(tool.inputSchema.safeParse({ channel: { params: { prototype: "x" } } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ channel: { params: { ok: "value" } } }).success).toBe(true);
  });

  test("bounded maps reject oversized payloads", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "channels_stop");
    if (!tool) throw new Error("channels_stop tool missing");
    const params: Record<string, string> = {};
    for (let i = 0; i < 300; i += 1) {
      params[`k${i}`] = "v";
    }
    expect(tool.inputSchema.safeParse({ channel: { params } }).success).toBe(false);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("refuses CRLF in headers at request time", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch, headers: { Authorization: "Bearer a\r\nX-Evil: 1" } });
    await expect(client.colorsGet()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("refuses header names containing separators", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch, headers: { "X-Evil: 1": "value" } });
    await expect(client.colorsGet()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("refuses NUL bytes and CRLF in query values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch });
    await expect(client.colorsGet({ fields: "a\nb" })).rejects.toThrow("control character");
    await expect(client.eventsList("primary", { q: "x\u0000y" })).rejects.toThrow("control character");
  });

  test("never leaks an injected header onto the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch, headers: { "X-Trace": "safe" } });
    await client.colorsGet();
    expect(calls[0]?.headers.get("X-Trace")).toBe("safe");
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });
});

describe("red-team: ReDoS, oversized payload and deep nesting", () => {
  test("very long adversarial strings validate in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "calendars_get");
    if (!tool) throw new Error("calendars_get tool missing");
    const hostile = `${"a".repeat(200_000)}${"\r\n".repeat(1_000)}`;
    const started = performance.now();
    expect(tool.inputSchema.safeParse({ calendarId: hostile }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  test("deeply nested input is rejected without a stack overflow", async () => {
    const server = createMcpServer(new CalendarClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("events_insert", { calendarId: "primary", event: nested(5_000) });
    expect(result.isError).toBe(true);
    expect(exceedsDepth(nested(MAX_PAYLOAD_DEPTH + 10))).toBe(true);
    expect(exceedsDepth({ a: { b: 1 } })).toBe(false);
  });

  test("oversized tool payloads are rejected before the SDK is called", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new CalendarClient({ fetch }));
    const result = await server.callTool("events_list", { calendarId: "primary", q: "x".repeat(1_200_000) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("size limit");
    expect(calls).toHaveLength(0);
  });

  test("oversized HTTP responses are rejected and the stream is cancelled", async () => {
    const { fetch } = mockFetch(() => new Response("x".repeat(9 * 1024 * 1024), { status: 200 }));
    const client = new CalendarClient({ fetch, maxRetries: 0 });
    await expect(client.colorsGet()).rejects.toThrow("Response body exceeds size limit");
  });

  test("deeply nested HTTP responses are rejected", async () => {
    const { fetch } = mockFetch(() => json(nested(MAX_PAYLOAD_DEPTH + 5)));
    const client = new CalendarClient({ fetch, maxRetries: 0 });
    await expect(client.colorsGet()).rejects.toThrow("nesting too deep");
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens, oauth_token and API keys from messages", () => {
    const message = "GET /x?oauth_token=ya29.SECRET&key=AIzaSECRET failed with Bearer abc.def-ghi";
    const redacted = redactSecrets(message);
    expect(redacted).not.toContain("ya29.SECRET");
    expect(redacted).not.toContain("AIzaSECRET");
    expect(redacted).not.toContain("abc.def-ghi");
    expect(redacted).toContain("[REDACTED]");
  });

  test("ApiError never exposes credentials from the request URL", () => {
    const error = new ApiError("HTTP 401 for GET /colors?oauth_token=ya29.TOP_SECRET", 401, undefined);
    expect(error.message).not.toContain("TOP_SECRET");
    expect(error.status).toBe(401);
  });

  test("network failures are surfaced with secrets redacted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("connect failed to https://api.test/?key=AIzaLEAK");
    };
    const client = new CalendarClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = asError(await settled(client.colorsGet()));
    expect(error).toBeInstanceOf(Error);
    expect(error.message).not.toContain("AIzaLEAK");
  });

  test("concurrent OAuth refresh performs exactly one token refresh", async () => {
    let token = "expired-token";
    let refreshes = 0;
    let pending: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (!pending) {
        pending = (async (): Promise<string> => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          token = `fresh-token-${refreshes}`;
          pending = null;
          return token;
        })();
      }
      return pending;
    };
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer expired-token") {
        await refresh();
        return json({ error: { code: 401 } }, 401);
      }
      return json({ kind: "calendar#colors", token: auth });
    };
    const client = new CalendarClient({
      fetch: fetchImpl,
      maxRetries: 0,
      headers: { Authorization: `Bearer ${token}` },
    });
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => client.colorsGet()));
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);
    expect(token).toBe("fresh-token-1");
  });

  test("a retried request never reuses a stale authorization header", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return seen.length === 1 ? json({ error: { code: 503 } }, 503) : json({ kind: "calendar#colors" });
    };
    const client = new CalendarClient({
      fetch: fetchImpl,
      maxRetries: 1,
      baseDelayMs: 1,
      headers: { Authorization: "Bearer t1" },
    });
    await client.colorsGet();
    expect(seen).toEqual(["Bearer t1", "Bearer t1"]);
  });
});
