import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TokenRefresher,
  assertSafePathValue,
  redact,
  type FetchLike,
  type OAuthTokenRequest,
  type QueryValue,
  type TrackUploadPayload,
} from "../src/client";
import { createMcpServer, MAX_INPUT_DEPTH, MAX_INPUT_NODES, MAX_INPUT_STRING } from "../src/mcp";

const SECRET = "super-secret-token-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function recordingFetch(status = 200, body = "{}"): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(body, { status });
  };
  return { fetch: fetchImpl, calls };
}

/** Build hostile input without a type suppression on the value side. */
function hostile(json: string): Record<string, QueryValue> {
  return JSON.parse(json) as Record<string, QueryValue>;
}

describe("redteam: SSRF and origin override", () => {
  test("host injection through the path cannot change the request origin", () => {
    const client = new OrchidClient();
    const schemeRelative = client.buildUrl("//evil.example.test/me");
    expect(schemeRelative.origin).toBe("https://api.soundcloud.com");
    expect(schemeRelative.hostname).toBe("api.soundcloud.com");

    const userinfo = client.buildUrl("@evil.example.test/me");
    expect(userinfo.origin).toBe("https://api.soundcloud.com");
    expect(userinfo.username).toBe("");
    expect(userinfo.password).toBe("");

    const backslash = client.buildUrl("/\\evil.example.test/me");
    expect(backslash.origin).toBe("https://api.soundcloud.com");
  });

  test("absolute and scheme-relative base URLs are rejected before any fetch", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://evil.example.test" }).buildUrl("/me")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@api.soundcloud.com" }).buildUrl("/me")).toThrow(
      "Embedded credentials"
    );
    const scoped = new OrchidClient({ baseUrl: "https://api.soundcloud.com/v1" });
    expect(scoped.buildUrl("/me").pathname).toBe("/v1/me");
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double encoded traversal segments are refused", () => {
    const attacks = ["../../admin", "..%2fadmin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "1/../../me", "a\\b"];
    for (const attack of attacks) {
      expect(() => assertSafePathValue("track_id", attack)).toThrow("Unsafe path parameter");
    }
    expect(assertSafePathValue("track_id", "42")).toBe("42");
    expect(assertSafePathValue("track_id", "a b")).toBe("a%20b");
  });

  test("a hostile path parameter never reaches fetch", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    const hostileId = "%2e%2e%2f%2e%2e%2fme" as unknown as number;
    await expect(client.getTrack(hostileId)).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("malformed percent encoding is rejected instead of silently decoded", () => {
    expect(() => assertSafePathValue("track_id", "%zz")).toThrow("Malformed encoding");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a query object cannot pollute Object.prototype", () => {
    const client = new OrchidClient();
    const hostileQuery = hostile('{"__proto__":{"polluted":"yes"}}');
    expect(() => client.buildUrl("/tracks", hostileQuery)).toThrow("Unsafe query parameter");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype in a nested deepObject range is refused", () => {
    const client = new OrchidClient();
    const nested = JSON.parse('{"bpm":{"constructor":{"prototype":{"x":1}}}}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/tracks", nested)).toThrow("Unsafe query parameter");
  });

  test("prototype keys are refused in multipart form payloads and OAuth bodies", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    const payload = JSON.parse('{"track[title]":"ok","__proto__":{"x":1}}') as TrackUploadPayload;
    await expect(client.uploadTrack(payload)).rejects.toThrow("Unsafe form field");
    await expect(
      client.exchangeToken(JSON.parse('{"grant_type":"password","__proto__":{"x":1}}') as unknown as OAuthTokenRequest)
    ).rejects.toThrow("Unsafe form field");
    expect(calls).toHaveLength(0);
  });

  test("MCP tool input with a prototype key is rejected before the schema runs", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const result = await server.callTool("search_tracks", JSON.parse('{"__proto__":{"polluted":true}}'));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unsafe key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header is rejected and no request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Tenant": "a\r\nX-Admin: true" } });
    await expect(client.getMe()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("CRLF embedded in the OAuth token cannot split the Authorization header", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, token: "abc\r\nX-Injected: 1" });
    await expect(client.getMe()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("a prototype-named header is refused", async () => {
    const { fetch } = recordingFetch();
    const headers = JSON.parse('{"__proto__":"evil"}') as Record<string, string>;
    const client = new OrchidClient({ fetch, headers });
    await expect(client.getMe()).rejects.toThrow("Unsafe header name");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized strings are refused by the MCP schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const result = await server.callTool("search_tracks", { q: "a".repeat(MAX_INPUT_STRING + 1) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("too long");
  });

  test("deeply nested input is refused before Zod walks it", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    let nested: unknown = 1;
    for (let depth = 0; depth <= MAX_INPUT_DEPTH + 4; depth += 1) {
      nested = { a: nested };
    }
    const result = await server.callTool("search_tracks", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nested too deeply");
  });

  test("a node bomb is refused quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const started = Date.now();
    const result = await server.callTool("search_tracks", { ids: Array.from({ length: MAX_INPUT_NODES + 50 }, () => 1) });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested and oversized response bodies are rejected", async () => {
    const deep = "[".repeat(400) + "]".repeat(400);
    const deepClient = new OrchidClient({ fetch: recordingFetch(200, deep).fetch, maxRetries: 0 });
    const deepError = await deepClient.getMe().catch((err: unknown) => err);
    expect(deepError instanceof Error).toBe(true);
    expect((deepError as Error).message).toContain("nested too deeply");

    const huge = JSON.stringify({ blob: "x".repeat(2_000_001) });
    const hugeClient = new OrchidClient({ fetch: recordingFetch(200, huge).fetch, maxRetries: 0 });
    await expect(hugeClient.getMe()).rejects.toThrow("Response body too large");
  });
});

describe("redteam: auth token leakage", () => {
  test("redact removes bearer, oauth and form credentials", () => {
    const text = redact(
      "Authorization: Bearer abc.def OAuth tok-123 access_token=aaa&client_secret=bbb&password=ccc refresh_token=ddd"
    );
    for (const secret of ["abc.def", "tok-123", "aaa", "bbb", "ccc", "ddd"]) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain("[redacted]");
  });

  test("a failing request never echoes the token in its error", async () => {
    const { fetch } = recordingFetch(401, JSON.stringify({ error: "invalid_token" }));
    const client = new OrchidClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect((error as Error).message).not.toContain(SECRET);
  });

  test("a token refresh failure is redacted and still an ApiError", async () => {
    const { fetch } = recordingFetch(400, JSON.stringify({ error: "invalid_grant" }));
    const refresher = new TokenRefresher(new OrchidClient({ fetch, maxRetries: 0 }));
    const payload: OAuthTokenRequest = {
      grant_type: "refresh_token",
      client_id: "cid",
      client_secret: SECRET,
      refresh_token: SECRET,
    };
    const error = await refresher.refresh(payload).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect((error as Error).message).not.toContain(SECRET);
    expect(refresher.pending).toBe(0);
  });

  test("concurrent refreshes do not multiply the network calls (race exploit)", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 }), { status: 200 });
    };
    const refresher = new TokenRefresher(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const payload: OAuthTokenRequest = { grant_type: "refresh_token", client_id: "c", client_secret: "s", refresh_token: "r" };
    const tokens = await Promise.all(Array.from({ length: 12 }, () => refresher.refresh(payload)));
    expect(calls).toBe(1);
    expect(new Set(tokens.map((token) => token.access_token))).toEqual(new Set(["tok"]));
    expect(refresher.pending).toBe(0);
  });
});
