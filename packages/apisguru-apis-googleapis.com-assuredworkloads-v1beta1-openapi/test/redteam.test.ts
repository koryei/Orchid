import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  AssuredWorkloadsClient,
  buildQuery,
  createClient,
  expandPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";
import {
  assertSafeHeader,
  assertSafeInput,
  redactSecrets,
  sanitizeJson,
  TokenRefresher,
} from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE = "https://assuredworkloads.googleapis.com";
const WORKLOAD = "organizations/123/locations/us-east1/workloads/aw-1";
const SECRET_TOKEN = "ya29.super-secret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and absolute foreign paths", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.net/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.net/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\\\evil.example.net")).toThrow(/foreign origin/);
    const client = createClient({ baseUrl: BASE });
    expect(() => client.buildUrl("//attacker.tld/v1beta1/x")).toThrow(/foreign origin/);
    expect(client.buildUrl("/v1beta1/organizations/1")).toBe(`${BASE}/v1beta1/organizations/1`);
  });

  test("keeps the configured origin when a base URL carries a path", () => {
    const client = createClient({ baseUrl: "https://assuredworkloads.googleapis.com/" });
    const url = new URL(client.buildUrl("/v1beta1/organizations/1/workloads"));
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("assuredworkloads.googleapis.com");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses dot segments, encoded dots and encoded slashes", () => {
    const hostile = [
      "../../../etc/passwd",
      "organizations/1/../../admin",
      "%2e%2e%2fadmin",
      "..%2f..%2fadmin",
      "organizations%2f1",
      "..\\..\\windows",
      "evil\r\nX-Injected: 1",
    ];
    for (const value of hostile) {
      expect(() => expandPath("/v1beta1/{name}", { name: value })).toThrow(/Unsafe path parameter/);
    }
  });

  test("still expands legitimate resource names into one encoded segment", () => {
    expect(expandPath("/v1beta1/{name}", { name: WORKLOAD })).toBe(
      `/v1beta1/${encodeURIComponent(WORKLOAD)}`
    );
  });

  test("a traversal attempt in a client call never reaches fetch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AssuredWorkloadsClient({ fetch, maxRetries: 0 });
    await expect(client.getViolation({ name: "../../secrets" })).rejects.toThrow(
      /Unsafe path parameter/
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"keep":1}'
    ) as JsonObject;
    const clean = sanitizeJson(hostile);
    expect(clean["keep"]).toBe(1);
    expect(Object.keys(clean)).not.toContain("__proto__");
    expect(Object.keys(clean)).not.toContain("constructor");
    const probe: JsonObject = {};
    expect(probe["polluted"]).toBeUndefined();
  });

  test("buildQuery drops polluting keys", () => {
    const params = JSON.parse('{"__proto__":"x","constructor":"y","pageSize":2}') as Record<
      string,
      string | number
    >;
    expect(buildQuery(params)).toBe("?pageSize=2");
  });

  test("a polluting body is neutralised before it is serialized", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AssuredWorkloadsClient({ fetch });
    const body = JSON.parse('{"__proto__":{"admin":true},"displayName":"Safe"}') as JsonObject;
    await client.patchWorkload({ name: WORKLOAD }, body);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(Object.keys(sent)).toEqual(["displayName"]);
    expect(sent["displayName"]).toBe("Safe");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses header values containing CRLF or NUL", () => {
    expect(() => assertSafeHeader("X-Tenant", "a\r\nX-Evil: 1")).toThrow(/Unsafe header/);
    expect(() => assertSafeHeader("X-Tenant", "a\nX-Evil: 1")).toThrow(/Unsafe header/);
    expect(() => assertSafeHeader("X-Tenant", "a\u0000b")).toThrow(/Unsafe header/);
    expect(() => assertSafeHeader("Bad Name", "ok")).toThrow(/Unsafe header/);
    expect(() => assertSafeHeader("X-Ok", "fine")).not.toThrow();
  });

  test("client rejects an injected per-request header before fetch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AssuredWorkloadsClient({ fetch, maxRetries: 0 });
    await expect(
      client.getViolation({ name: WORKLOAD }, { headers: { "X-Tenant": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow(/Unsafe header/);
    expect(calls).toHaveLength(0);
  });

  test("constructor rejects an injected default header", () => {
    expect(() => new AssuredWorkloadsClient({ headers: { "X-Evil\r\nX-More": "1" } })).toThrow(
      /Unsafe header/
    );
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("refuses deeply nested MCP input in bounded time", () => {
    let nested = "{}";
    for (let i = 0; i < 200; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const bomb = JSON.parse(nested) as JsonObject;
    const started = Date.now();
    expect(() => assertSafeInput(bomb)).toThrow(/nesting too deep/);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("refuses an oversized MCP input", () => {
    const wide: JsonObject = { items: new Array(30_000).fill("x") };
    expect(() => assertSafeInput(wide)).toThrow(/too large/);
  });

  test("oversized filter and name strings are rejected by the schema, not matched", () => {
    const huge = "a".repeat(5000);
    expect(findTool("listWorkloads")?.inputSchema.safeParse({ parent: WORKLOAD, filter: huge }).success).toBe(
      false
    );
    expect(findTool("getViolation")?.inputSchema.safeParse({ name: huge }).success).toBe(false);
  });

  test("callTool refuses a nesting bomb before any network call", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AssuredWorkloadsClient({ fetch });
    let nested = "{}";
    for (let i = 0; i < 200; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const bomb = JSON.parse(nested) as JsonObject;
    await expect(callTool("getViolation", bomb, client)).rejects.toThrow(/nesting too deep/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redacts every secret from a message", () => {
    const message = `failed with Bearer ${SECRET_TOKEN} and key key-abcdef`;
    const clean = redactSecrets(message, [SECRET_TOKEN, "key-abcdef"]);
    expect(clean).not.toContain(SECRET_TOKEN);
    expect(clean).not.toContain("key-abcdef");
    expect(clean).toContain("[redacted]");
  });

  test("an error message never contains the access token", async () => {
    const failing = (async () => {
      throw new Error(`network rejected Bearer ${SECRET_TOKEN}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new AssuredWorkloadsClient({ fetch: failing, accessToken: SECRET_TOKEN, maxRetries: 0 });
    let message = "";
    try {
      await client.getViolation({ name: WORKLOAD });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain(SECRET_TOKEN);
  });

  test("concurrent token refreshes collapse into a single in-flight call", async () => {
    let refreshes = 0;
    const refresher = new TokenRefresher(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all([refresher.get(), refresher.get(), refresher.get()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(refresher.current).toBe(tokens[0] ?? "");
    refresher.invalidate();
    expect(await refresher.get()).toBe("token-2");
  });

  test("the source tree never logs a credential", () => {
    const source = readFileSync(new URL("../src/client.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/console\.(?:log|error|warn)\([^)]*accessToken/);
    expect(source).toContain("redactSecrets");
  });
});
