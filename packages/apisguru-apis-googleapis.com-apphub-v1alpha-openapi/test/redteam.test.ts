import { describe, expect, test } from "bun:test";
import { OrchidClient, type ClientOptions, type FetchLike, type QueryParams } from "../src/client";
import { HardenedClient, createHardenedClient } from "../src/hardened";
import { MAX_DEPTH, SecurityError, redact, safeJsonParse } from "../src/hardening";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { findPoisonKey, safeHeaderName, safeHeaderValue } from "../src/safety";

const HOST = "projects/host-proj/locations/us-east1";
const SECRET = "sup3r-secret-token-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function recordingFetch(response: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function hardened(overrides: ClientOptions = {}): HardenedClient {
  return createHardenedClient({ maxRetries: 0, ...overrides });
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a userinfo origin override in the base URL", () => {
    const client = hardened({ baseUrl: "https://apphub.googleapis.com@evil.test" });
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "projects/p" })).toThrow("SSRF");
  });

  test("refuses an absolute URL smuggled through a path parameter", () => {
    expect(() => hardened().buildUrl("/v1alpha/{name}", { name: "https://evil.test/steal" })).toThrow(
      "traversal blocked"
    );
  });

  test("refuses a non-http scheme and keeps the request on the API host", async () => {
    expect(() => hardened({ baseUrl: "file:///etc" }).buildUrl("/v1alpha/{name}", { name: "projects/p" })).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = recordingFetch(() => json({ locations: [] }));
    await hardened({ fetch }).listLocations("projects/p");
    expect(new URL(calls[0]?.url ?? "").host).toBe("apphub.googleapis.com");
  });
});

describe("redteam: path traversal", () => {
  test("refuses literal, percent-encoded and doubly encoded traversal", () => {
    const client = hardened();
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "../../admin" })).toThrow("traversal blocked");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "%2e%2e%2fadmin" })).toThrow("traversal blocked");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "%252e%252e%252fadmin" })).toThrow("traversal blocked");
  });

  test("refuses encoded slashes, backslashes and NUL bytes", () => {
    const client = hardened();
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "projects%2F..%2Fother" })).toThrow("traversal blocked");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "projects\\..\\other" })).toThrow("traversal blocked");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "projects\u0000/p" })).toThrow("CRLF");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "%zz" })).toThrow("malformed encoding");
  });

  test("keeps legitimate multi-segment resource names working", () => {
    const url = hardened().buildUrl("/v1alpha/{parent}/applications", { parent: HOST });
    expect(url.pathname).toBe(`/v1alpha/${HOST}/applications`);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ in a parsed JSON body before any fetch", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const poisoned = JSON.parse('{"displayName":"x","__proto__":{"polluted":true}}');
    await expect(
      hardened({ fetch }).request("POST", "/v1alpha/{parent}/applications", {
        pathParams: { parent: HOST },
        body: poisoned,
      })
    ).rejects.toThrow("Prototype-polluting key rejected");
    expect(calls).toHaveLength(0);
  });

  test("refuses constructor.prototype in query keys and nested bodies", () => {
    const client = hardened();
    const poisonedQuery = JSON.parse('{"__proto__":"x"}') as QueryParams;
    expect(() => client.buildUrl("/v1alpha/{parent}/applications", { parent: HOST }, poisonedQuery)).toThrow(
      "Prototype-polluting query key"
    );
    const nested = JSON.parse('{"scope":{"constructor":{"prototype":{"isAdmin":true}}}}');
    expect(findPoisonKey(nested)).toBe("constructor");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in header values, names, query values and path parameters", () => {
    expect(() => safeHeaderValue("ok\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => safeHeaderName("X-Bad Header")).toThrow("Invalid header name");
    expect(() => hardened().buildUrl("/v1alpha/{name}", { name: "projects/p" }, { filter: "a\nb" })).toThrow("CRLF");
    expect(() => hardened().buildUrl("/v1alpha/{name}", { name: "projects/p\r\nHost: evil" })).toThrow("CRLF");
  });

  test("refuses an injected header name or value at construction time", () => {
    expect(() => hardened({ headers: { "X-Ok\r\nHost": "evil" } })).toThrow("Invalid header name");
    expect(() => hardened({ headers: { "X-Ok": "a\r\nHost: evil" } })).toThrow("CRLF");
    expect(() => hardened({ accessToken: "tok\r\nX-Evil: 1" })).toThrow("CRLF");
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("refuses deeply nested JSON instead of overflowing the stack", () => {
    const deep = `${"[".repeat(MAX_DEPTH + 50)}${"]".repeat(MAX_DEPTH + 50)}`;
    expect(() => safeJsonParse(deep)).toThrow("maximum depth");
  });

  test("refuses oversized JSON text and malformed JSON", () => {
    expect(() => safeJsonParse(" ".repeat(70_000))).toThrow("exceeds");
    expect(() => safeJsonParse('{"a":')).toThrow("Malformed JSON");
  });

  test("MCP schemas refuse deep nesting and poisoned keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_application");
    if (!tool) {
      throw new Error("create_application tool missing");
    }
    const deepValue: Record<string, unknown> = {};
    let cursor = deepValue;
    for (let index = 0; index < 40; index += 1) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    const deepInput = { parent: HOST, application: { scope: deepValue } };
    expect(tool.inputSchema.safeParse(deepInput).success).toBe(false);
    const poisoned = JSON.parse(`{"parent":"${HOST}","application":{"scope":{"__proto__":{"x":1}}}}`);
    expect(tool.inputSchema.safeParse(poisoned).success).toBe(false);
    const huge = { parent: HOST, application: { description: "a".repeat(60_000) } };
    expect(tool.inputSchema.safeParse(huge).success).toBe(false);
  });
});

describe("redteam: credential leakage and OAuth refresh race", () => {
  test("redacts bearer tokens and token query parameters from messages", () => {
    const message = redact(`failed Bearer ${SECRET} access_token=${SECRET}`);
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[REDACTED]");
  });

  test("error messages and MCP results never echo the access token", async () => {
    const { fetch } = recordingFetch(() => json({ error: { message: `bad token ${SECRET}` } }, 401));
    const error = await hardened({ fetch, accessToken: SECRET })
      .listApplications(HOST)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").not.toContain(SECRET);
    expect((error as { body?: unknown }).body).toBeUndefined();

    const server = createMcpServer(new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 }));
    const result = await server.callTool("list_applications", { parent: HOST });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(SECRET);
  });

  test("concurrent refresh callers coalesce into exactly one refresh", async () => {
    let refreshes = 0;
    const client = new HardenedClient({
      accessToken: "stale",
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh";
      },
    });
    const results = await Promise.all([client.refreshTokenOnce(), client.refreshTokenOnce(), client.refreshTokenOnce()]);
    expect(results).toEqual(["fresh", "fresh", "fresh"]);
    expect(refreshes).toBe(1);
    expect(client.refreshCountValue).toBe(1);
    expect(client.accessTokenValue).toBe("fresh");
  });

  test("a CRLF-bearing refreshed token is refused", async () => {
    const client = new HardenedClient({ refreshToken: async () => "tok\r\nX-Evil: 1" });
    const outcome: unknown = await client.refreshTokenOnce().catch((err: unknown) => err);
    expect(outcome instanceof SecurityError).toBe(true);
  });
});
