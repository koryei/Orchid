import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MAX_BODY_CHARS,
  MAX_BODY_DEPTH,
  OrchidClient,
  TokenRefresher,
  headerValue,
  isDangerousKey,
  pathValue,
  sanitizePayload,
  serializeBody,
  type AuthTokens,
  type FetchLike,
} from "../src/client";
import {
  MAX_ARRAY_ITEMS,
  MAX_INPUT_DEPTH,
  MAX_STRING_CHARS,
  assertSafeInput,
  assertSafePathValue,
  createMcpServer,
  createMcpTools,
} from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(payload: unknown = { ok: true }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function tokens(access: string, now: number): AuthTokens {
  return {
    accessToken: access,
    refreshToken: `${access}-refresh`,
    accessTokenExpires: new Date(now + 3_600_000).toISOString(),
    refreshTokenExpires: new Date(now + 86_400_000).toISOString(),
  };
}

describe("red team: SSRF and origin override", () => {
  test("protocol-relative and absolute path overrides stay on the pinned origin", () => {
    const client = new OrchidClient({ baseUrl: "https://ioe2api.ijenko.net" });
    expect(() => client.buildUrl("//evil.test/me")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("https://evil.test/me")).toThrow("URL origin mismatch");
    expect(client.buildUrl("/me").origin).toBe("https://ioe2api.ijenko.net");
  });

  test("non-HTTP base URL protocols are rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/me")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "gopher://evil.test" }).buildUrl("/me")).toThrow(
      "Unsupported protocol"
    );
  });

  test("a path segment cannot smuggle a query or fragment into the request", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/devices/x?redirect=https://evil.test")).toThrow(
      "Invalid characters in endpoint path"
    );
    expect(() => client.buildUrl("/devices/x#@evil.test")).toThrow("Invalid characters in endpoint path");
  });
});

describe("red team: path traversal", () => {
  test("dot segments and control characters in path parameters are rejected", () => {
    expect(() => pathValue("deviceId", "..")).toThrow("Unsafe path parameter");
    expect(() => pathValue("deviceId", ".")).toThrow("Unsafe path parameter");
    expect(() => pathValue("deviceId", "a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => pathValue("deviceId", "a\u0000b")).toThrow("Unsafe path parameter");
  });

  test("encoded traversal payloads stay inside one encoded segment", () => {
    const client = new OrchidClient();
    for (const attack of ["../../admin", "%2e%2e/%2e%2e/admin", "..%2f..%2fadmin", "a\\..\\b"]) {
      const url = client.buildUrl("/devices/{deviceId}", { deviceId: attack });
      expect(url.origin).toBe("https://ioe2api.ijenko.net");
      const segments = url.pathname.split("/");
      expect(segments).toHaveLength(3);
      expect(segments[1]).toBe("devices");
      expect(segments[2]).not.toBe(".");
      expect(segments[2]).not.toBe("..");
      expect(segments[2]?.includes("/")).toBe(false);
      expect(segments[2]?.includes("\\")).toBe(false);
    }
  });

  test("the MCP path guard mirrors the SDK guard", () => {
    expect(assertSafePathValue("placeId", "place-1")).toBe("place-1");
    expect(() => assertSafePathValue("placeId", "../admin")).toThrow("Unsafe path parameter");
    expect(() => assertSafePathValue("placeId", "a\\b")).toThrow("Unsafe path parameter");
    expect(() => assertSafePathValue("placeId", "..")).toThrow("Unsafe path parameter");
  });
});

describe("red team: prototype pollution", () => {
  test("dangerous keys are dropped from request bodies", () => {
    const polluted = JSON.parse(
      '{"name":"home","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"x":1}}}}'
    ) as Record<string, unknown>;
    const clean = sanitizePayload(polluted) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["name", "nested"]);
    expect(Object.keys(clean.nested as Record<string, unknown>)).toEqual([]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect(isDangerousKey("__proto__")).toBe(true);
    expect(isDangerousKey("constructor")).toBe(true);
    expect(isDangerousKey("prototype")).toBe(true);
    expect(isDangerousKey("name")).toBe(false);
  });

  test("prototype-polluting query keys are never serialized", async () => {
    const { fetch, calls } = recordingFetch([]);
    const client = new OrchidClient({ fetch });
    const query = JSON.parse('{"__proto__":"x","constructor":"y","embedMetadata":["a"]}') as Record<string, string>;
    await client.request("GET", "/places", { query });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("constructor")).toBeNull();
    expect(url.searchParams.get("embedMetadata")).toBe("a");
  });

  test("prototype-polluting server responses are sanitized", async () => {
    const { fetch } = recordingFetch(JSON.parse('{"__proto__":{"polluted":true},"id":"p1"}'));
    const client = new OrchidClient({ fetch });
    const place = (await client.place("place-1")) as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(place.id).toBe("p1");
    expect(Object.keys(place)).toEqual(["id"]);
  });

  test("the MCP input guard rejects unsafe keys at any depth", async () => {
    const nested = JSON.parse('{"body":{"a":[{"__proto__":{"x":1}}]}}');
    expect(() => assertSafeInput(nested)).toThrow("unsafe key");
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const result = await server.callTool("place_patch", {
      path: { placeId: "p1" },
      body: JSON.parse('{"name":"x","__proto__":{"polluted":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unsafe key");
  });
});

describe("red team: CRLF and header injection", () => {
  test("header values containing CR, LF or NUL are rejected", () => {
    expect(() => headerValue("ok")).not.toThrow();
    expect(() => headerValue("a\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => headerValue("a\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => headerValue("a\u0000b")).toThrow("Invalid CRLF sequence");
  });

  test("an injected custom header aborts the request before any fetch", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "1\r\nX-Admin: true" } });
    await expect(client.me()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("an injected access token never reaches the wire", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, accessToken: "tok\nSet-Cookie: session=evil" });
    await expect(client.me()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("oversized strings and arrays are rejected by the MCP schemas", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "place_devices");
    if (!tool) {
      throw new Error("place_devices tool missing");
    }
    const huge = "a".repeat(MAX_STRING_CHARS + 1);
    expect((await tool.handler({ path: { placeId: huge } })).isError).toBe(true);
    const many = Array.from({ length: MAX_ARRAY_ITEMS + 1 }, (_value, index) => `k${index}`);
    expect((await tool.handler({ path: { placeId: "p1" }, query: { embedMetadata: many } })).isError).toBe(true);
    expect((await tool.handler({ path: { placeId: "p1" }, query: { embedMetadata: ["color"] } })).isError).toBe(
      undefined
    );
  });

  test("deeply nested input is rejected in linear time", async () => {
    let nested: unknown = "leaf";
    for (let index = 0; index < MAX_INPUT_DEPTH + 5; index += 1) {
      nested = { next: nested };
    }
    const started = performance.now();
    expect(() => assertSafeInput(nested)).toThrow("nesting too deep");
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "functionality_set");
    if (!tool) {
      throw new Error("functionality_set tool missing");
    }
    const result = await tool.handler({
      path: { functionalityId: "f1", attributeName: "a1" },
      body: nested,
    });
    expect(result.isError).toBe(true);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("oversized request bodies are refused before serialization", () => {
    const big = "x".repeat(MAX_BODY_CHARS + 1);
    expect(() => serializeBody({ code: big })).toThrow("Request body too large");
    expect(serializeBody({ code: "small" })).toBe('{"code":"small"}');
    let deep: unknown = 1;
    for (let index = 0; index < MAX_BODY_DEPTH + 5; index += 1) {
      deep = [deep];
    }
    expect(() => serializeBody(deep)).toThrow("Payload nesting too deep");
  });

  test("a catastrophic-backtracking selector is handled in bounded time", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "place_functionalities");
    if (!tool) {
      throw new Error("place_functionalities tool missing");
    }
    const evil = `${"a|".repeat(500)}${"!".repeat(1_000)}`;
    expect(evil.length).toBeLessThan(MAX_STRING_CHARS);
    const started = performance.now();
    const result = await tool.handler({ path: { placeId: "p1" }, query: { devices: evil } });
    expect(result.isError).toBeUndefined();
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("red team: auth token leakage and refresh races", () => {
  test("error messages never echo the access token", async () => {
    const secret = "super-secret-token-value";
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ code: 401, message: "bad token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 });
    const error = await client.me().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as ApiError).message)).not.toContain(secret);
    expect(JSON.stringify((error as ApiError).body)).not.toContain(secret);
  });

  test("concurrent refresh callers never race two exchanges", async () => {
    let exchanges = 0;
    const now = 1_000_000;
    const refresher = new TokenRefresher({
      refresh: async () => {
        exchanges += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return tokens(`access-${exchanges}`, now);
      },
      now: () => now,
    });
    const results = await Promise.all(Array.from({ length: 32 }, () => refresher.get(true)));
    expect(exchanges).toBe(1);
    expect(refresher.refreshCount).toBe(1);
    expect(new Set(results.map((entry) => entry.accessToken)).size).toBe(1);
  });

  test("a rejected refresh leaves no pending promise behind", async () => {
    let attempts = 0;
    const now = 1_000_000;
    const refresher = new TokenRefresher({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh rejected");
        }
        return tokens("access-recovered", now);
      },
      now: () => now,
    });
    await expect(refresher.get()).rejects.toThrow("refresh rejected");
    await expect(refresher.get()).resolves.toMatchObject({ accessToken: "access-recovered" });
    expect(refresher.refreshCount).toBe(2);
  });
});
