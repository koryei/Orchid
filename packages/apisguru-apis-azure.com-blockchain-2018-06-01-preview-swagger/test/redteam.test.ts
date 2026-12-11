import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";
import {
  assertEndpointPath,
  assertHeaderName,
  assertPathSegment,
  assertQuery,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJson,
} from "../src/security";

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
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function deferred(): { promise: Promise<string>; resolve: (value: string) => void } {
  let resolve: (value: string) => void = () => undefined;
  const promise = new Promise<string>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const SUB = "51766542-3ed7-4a72-a187-0c8ab644ddab";
const RG = "mygroup";
const MEMBER = "contosemember1";
const TOKEN = "super-secret-token-value";

describe("red-team: path traversal", () => {
  test("refuses ../, %2e%2e, encoded slashes and backslashes in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = ["../../subscriptions/evil", "..%2f..%2fadmin", "%2e%2e%2fsecret", "a/b", "a\\b", "..", "./x"];
    for (const value of hostile) {
      await expect(client.blockchainMembersGet(SUB, RG, value)).rejects.toThrow(
        "Invalid path parameter: blockchainMemberName"
      );
    }
    expect(calls).toHaveLength(0);
    expect(() => assertPathSegment("..", "id")).toThrow();
    expect(assertPathSegment(MEMBER, "id")).toBe(MEMBER);
  });

  test("refuses dot-segments smuggled into an assembled endpoint path", () => {
    expect(() => assertEndpointPath("/subscriptions/../../admin")).toThrow("path traversal blocked");
    expect(() => assertEndpointPath("/subscriptions/%2e%2e/admin")).toThrow("path traversal blocked");
    expect(() => assertEndpointPath("/subscriptions/a\\b")).toThrow("Invalid endpoint path");
    expect(assertEndpointPath("/subscriptions/x/providers")).toBe("/subscriptions/x/providers");
  });
});

describe("red-team: SSRF / origin override", () => {
  test("keeps the configured origin and never lets a path or query repoint the host", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.blockchainMembersListAll(SUB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.username).toBe("");
    expect(client.buildUrl("//evil.example/steal").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("//evil.example/steal").host).toBe("management.azure.com");
    const metadata = client.buildUrl("/x", { next: "http://169.254.169.254/latest/meta-data" });
    expect(metadata.origin).toBe("https://management.azure.com");
    expect(metadata.host).toBe("management.azure.com");
  });

  test("rejects non-HTTP protocols, embedded credentials and cross-origin bases", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://attacker:secret@management.azure.com" }).buildUrl("/x")).toThrow(
      "SSRF blocked"
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("drops __proto__ / constructor / prototype keys from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: MEMBER }));
    const client = new OrchidClient({ fetch });
    const hostile: unknown = JSON.parse('{"location":"x","__proto__":{"polluted":true},"constructor":{"prototype":1}}');
    await client.blockchainMembersCreate(SUB, RG, MEMBER, hostile as never);
    const sent: unknown = JSON.parse(calls[0]?.body ?? "null");
    const record = sent as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(record, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(record, "constructor")).toBe(false);
    expect(record["location"]).toBe("x");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
  });

  test("refuses prototype-polluting query names and sanitises nested payloads", () => {
    expect(() => assertQuery(JSON.parse('{"__proto__":{"x":1}}'))).toThrow("Invalid query parameter name");
    expect(() => assertQuery(JSON.parse('{"constructor":{"x":1}}'))).toThrow("Invalid query parameter name");
    expect(assertQuery({ "api-version": "1", empty: "" })).toEqual([["api-version", "1"]]);
    const nested: unknown = sanitizeJson(JSON.parse('{"a":{"__proto__":{"hit":1},"b":[{"constructor":2}]}}'));
    expect(JSON.parse(JSON.stringify(nested))).toEqual({ a: { b: [{}] } });
  });

  test("refuses deep-nesting denial of service payloads", () => {
    let deep: Record<string, unknown> = {};
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(() => sanitizeJson(deep)).toThrow("JSON body exceeds maximum nesting depth");
    expect(sanitizeJson({ ok: [1, 2, { three: 3 }] })).toEqual({ ok: [1, 2, { three: 3 }] });
  });
});

describe("red-team: CRLF / header injection", () => {
  test("refuses CRLF in the bearer token and in custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, accessToken: `${TOKEN}\r\nX-Injected: 1` });
    await expect(injected.operationsList()).rejects.toThrow("Invalid header value for Authorization");
    expect(() => new OrchidClient({ fetch, headers: { "X-Test": "a\nSet-Cookie: sid=1" } })).toThrow(
      "Invalid header value for X-Test"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects malformed header names and control characters", () => {
    expect(() => assertHeaderName("X Bad\r\nName")).toThrow("Invalid header name");
    expect(() => assertHeaderName("X-Ok_1")).not.toThrow();
    expect(() => sanitizeHeaderValue("ok\nno", "X-Test")).toThrow("control characters are not allowed");
    expect(sanitizeHeaderValue("plain", "X-Test")).toBe("plain");
  });
});

describe("red-team: ReDoS / oversized payloads in MCP schemas", () => {
  test("MCP schemas reject oversized strings and unbounded collections quickly", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const member = tools.find((entry) => entry.name === "blockchain_members_create");
    if (!member) {
      throw new Error("blockchain_members_create tool missing");
    }
    const hugeName = "a".repeat(100_000);
    const started = Date.now();
    const oversized = await member.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      blockchainMemberName: MEMBER,
      body: { location: hugeName },
    });
    const rules = await member.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      blockchainMemberName: MEMBER,
      body: { properties: { firewallRules: new Array(5000).fill({ ruleName: "r" }) } },
    });
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(oversized.isError).toBe(true);
    expect(rules.isError).toBe(true);
    expect(oversized.content[0]?.text.length).toBeLessThan(300);
  });

  test("MCP schemas reject prototype keys in tag maps without polluting Object", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const member = tools.find((entry) => entry.name === "blockchain_members_create");
    if (!member) {
      throw new Error("blockchain_members_create tool missing");
    }
    const result = await member.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      blockchainMemberName: MEMBER,
      body: JSON.parse('{"tags":{"__proto__":"x"}}'),
    });
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>)["x"]).toBeUndefined();
    const accepted = member.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      blockchainMemberName: MEMBER,
      body: { tags: { env: "prod" } },
    });
    expect(accepted.success).toBe(true);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("error messages never contain the access token", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad token ${TOKEN}` }, 403));
    const client = new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.blockchainMembersList(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("HTTP 403");
    expect(redactSecrets(`leak ${TOKEN} and Bearer abc.def`, [TOKEN])).toBe("leak [REDACTED] and Bearer [REDACTED]");
  });

  test("concurrent 401s share a single token refresh (no refresh stampede)", async () => {
    const gate = deferred();
    let refreshCalls = 0;
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer fresh-token" ? json({ value: [] }) : json({ message: "expired" }, 401);
    });
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 1,
      refreshAccessToken: () => {
        refreshCalls += 1;
        return gate.promise;
      },
    });
    const pending = Promise.all([
      client.blockchainMembersList(SUB, RG),
      client.skusList(SUB),
      client.blockchainMembersListAll(SUB),
    ]);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(refreshCalls).toBe(1);
    gate.resolve("fresh-token");
    await expect(pending).resolves.toHaveLength(3);
    expect(refreshCalls).toBe(1);
    expect(calls.filter((call) => call.headers.get("Authorization") === "Bearer fresh-token")).toHaveLength(3);
  });
});
