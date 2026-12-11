import { describe, expect, test } from "bun:test";
import {
  TrafficManagerClient,
  encodeSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  type FetchLike,
  type Profile,
  type QueryValue,
} from "../src/client";
import { createHardenedMcpServer, guardToolInput, redactSecrets } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (call: number) => Response | Promise<Response>): {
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
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function hostileRecord(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const PROFILE = "profile1";

describe("red-team: SSRF and origin override", () => {
  test("protocol-relative path cannot retarget the request host", () => {
    const client = new TrafficManagerClient();
    expect(() => client.buildUrl("//attacker.example/steal")).toThrow("SSRF blocked");
    const safe = client.buildUrl("/providers/x", { next: "//attacker.example" });
    expect(safe.origin).toBe("https://management.azure.com");
    expect(safe.searchParams.get("next")).toBe("//attacker.example");
  });

  test("non-http base schemes are refused before any request", () => {
    const client = new TrafficManagerClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/providers")).toThrow("Unsupported protocol");
  });
});

describe("red-team: path traversal", () => {
  const vectors = ["..", ".", "%2e%2e", "..%2fsecret", "%2E%2E%5Cwin", "a/b", "a%2Fb"];

  test("every traversal vector is rejected before fetch runs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TrafficManagerClient({ fetch });
    for (const vector of vectors) {
      const error = await client
        .getProfile(SUBSCRIPTION, RESOURCE_GROUP, vector)
        .catch((err: unknown) => err);
      expect(messageOf(error)).toMatch(
        /Path traversal segment rejected|contains a path separator/
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("an oversized benign segment is encoded without backtracking blowup", () => {
    const long = "a".repeat(100_000);
    expect(encodeSegment("profileName", long)).toHaveLength(100_000);
  });
});

describe("red-team: prototype pollution", () => {
  test("dangerous keys are stripped from request bodies", async () => {
    const hostile = hostileRecord(
      '{"name":"p1","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"keep":1}'
    );
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(clean).toEqual({ name: "p1", keep: 1 });
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TrafficManagerClient({ fetch });
    await client.createOrUpdateProfile(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      PROFILE,
      hostile as unknown as Profile
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "p1", keep: 1 });
  });

  test("polluted query names and MCP inputs are refused", () => {
    const client = new TrafficManagerClient();
    const pollutedQuery = hostileRecord('{"__proto__":"1"}') as unknown as Record<
      string,
      QueryValue
    >;
    expect(() => client.buildUrl("/providers/x", pollutedQuery)).toThrow(
      "Unsafe query parameter name"
    );
    const guarded = guardToolInput(hostileRecord('{"__proto__":{"polluted":true}}'));
    expect(guarded?.isError).toBe(true);
    expect(guarded?.content[0]?.text).toContain("unsafe key");
  });

  test("cyclic payloads are rejected instead of overflowing", async () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    const { fetch } = mockFetch(() => json({}));
    const client = new TrafficManagerClient({ fetch });
    const error = await client
      .createOrUpdateProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE, cyclic as unknown as Profile)
      .catch((err: unknown) => err);
    expect(messageOf(error)).toContain("Cyclic payload rejected");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("header values, header names and tokens with CRLF are refused", async () => {
    const { fetch } = mockFetch(() => json({}));
    const valueInjection = new TrafficManagerClient({
      fetch,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
    });
    await expect(valueInjection.listProfilesBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const nameInjection = new TrafficManagerClient({ fetch, headers: { "Bad Name": "v" } });
    await expect(nameInjection.listProfilesBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Invalid header name"
    );

    const tokenInjection = new TrafficManagerClient({ fetch, token: "abc\r\nX-Evil: 1" });
    await expect(tokenInjection.listProfilesBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    expect(() => sanitizeHeaderValue("a\nb")).toThrow();
    expect(() => sanitizeHeaderName("X Bad")).toThrow();
    expect(sanitizeHeaderValue("plain")).toBe("plain");
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("deep nesting, node floods and huge strings are refused", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { child: deep };
    }
    expect(guardToolInput(deep)?.content[0]?.text).toContain("nesting too deep");
    expect(guardToolInput(Array.from({ length: 20_000 }, (_, i) => i))?.content[0]?.text).toContain(
      "too many nodes"
    );
    expect(guardToolInput({ s: "a".repeat(70_000) })?.content[0]?.text).toContain("string too long");
    expect(guardToolInput({ ok: "small" })).toBeNull();
  });

  test("the request body sanitizer bounds depth", async () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { child: deep };
    }
    const { fetch } = mockFetch(() => json({}));
    const client = new TrafficManagerClient({ fetch });
    const error = await client
      .createOrUpdateProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE, deep as unknown as Profile)
      .catch((err: unknown) => err);
    expect(messageOf(error)).toContain("Payload nesting too deep");
  });
});

describe("red-team: token leakage and refresh races", () => {
  const SECRET = "super-secret-token";

  test("transport errors never echo the bearer token", async () => {
    const throwing = mockFetch(() => {
      throw new Error(`upstream rejected ${SECRET}`);
    });
    const client = new TrafficManagerClient({
      fetch: throwing.fetch,
      token: SECRET,
      maxRetries: 0,
    });
    const error = await client.listProfilesBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    const message = messageOf(error);
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[REDACTED]");
  });

  test("HTTP failures expose status without the token", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new TrafficManagerClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.listProfilesBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(messageOf(error)).not.toContain(SECRET);
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new TrafficManagerClient({
      fetch,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 6 }, () => client.listProfilesBySubscription(SUBSCRIPTION)));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(6);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("hardened MCP server redacts bearer credentials from tool errors", async () => {
    const throwing = mockFetch(() => {
      throw new Error("refresh failed for Bearer abc.def.ghi");
    });
    const server = createHardenedMcpServer(
      new TrafficManagerClient({ fetch: throwing.fetch, maxRetries: 0 })
    );
    const result = await server.callTool("profiles_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      profileName: PROFILE,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("abc.def.ghi");
    expect(result.content[0]?.text).toContain("Bearer [REDACTED]");
    expect(redactSecrets("Bearer abc.def.ghi")).toBe("Bearer [REDACTED]");
  });
});
