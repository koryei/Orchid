import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  normalizeBaseUrl,
  redactSecrets,
  safeSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  type FetchLike,
  type WorkspaceScope,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const scope: WorkspaceScope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "myRg",
  operationalInsightsResourceProvider: "Microsoft.OperationalInsights",
  workspaceName: "myWorkspace",
};

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; urls: string[]; headers: Headers[] } {
  const urls: string[] = [];
  const headers: Headers[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    urls.push(url.toString());
    headers.push(new Headers(init?.headers));
    return handler(url, init, urls.length);
  };
  return { fetch: fetchImpl, urls, headers };
}

function ok(body: unknown = { value: [] }, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SSRF and origin override", () => {
  test("rejects protocol smuggling and credential-bearing base urls", () => {
    expect(() => normalizeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => normalizeBaseUrl("gopher://management.azure.com")).toThrow("Unsupported protocol");
    expect(() => normalizeBaseUrl("https://user:secret@management.azure.com")).toThrow("credentials");
    expect(() => normalizeBaseUrl("https://management.azure.com/?next=http://evil.test")).toThrow("query");
    expect(() => normalizeBaseUrl("https://management.azure.com/#@evil.test")).toThrow("fragment");
  });

  test("absolute-url path overrides cannot escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("SSRF");
    expect(client.buildUrl("/providers/Microsoft.SecurityInsights/operations").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("path parameters cannot inject an authority or scheme", () => {
    expect(() => safeSegment("//evil.test")).toThrow("Unsafe path parameter");
    expect(() => safeSegment("https://evil.test/x")).toThrow("Unsafe path parameter");
  });
});

describe("Path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal segments", () => {
    for (const hostile of ["../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fsecret", "%252e%252e%252f", "a\\b", ".."]) {
      expect(() => safeSegment(hostile)).toThrow();
    }
  });

  test("rejects traversal through the workspace scope before any request is sent", () => {
    const { fetch, urls } = recordingFetch(() => ok());
    const client = new OrchidClient({ fetch });
    expect(() =>
      client.call("Bookmarks_List", {
        scope: {
          ...scope,
          workspaceName: "../../subscriptions/other/providers/Microsoft.SecurityInsights",
        },
      })
    ).toThrow("Unsafe path parameter");
    expect(urls).toHaveLength(0);
  });

  test("encodes legitimate identifiers that merely contain dots", async () => {
    const { fetch, urls } = recordingFetch(() => ok());
    const client = new OrchidClient({ fetch, scope });
    await client.call("Bookmarks_Get", { params: { bookmarkId: "suspicious.activity-log.json" } });
    expect(new URL(urls[0] ?? "").pathname).toContain("/bookmarks/suspicious.activity-log.json");
  });
});

describe("Prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in request bodies", async () => {
    const { fetch, urls } = recordingFetch(() => ok({}));
    const client = new OrchidClient({ fetch, scope });
    await expect(
      client.call("AlertRules_CreateOrUpdate", {
        params: { ruleId: "rule1" },
        body: { ["__proto__"]: { polluted: true } },
      })
    ).rejects.toThrow("Unsafe object key");
    await expect(
      client.call("AlertRules_CreateOrUpdate", {
        params: { ruleId: "rule1" },
        body: { constructor: { prototype: { polluted: true } } },
      })
    ).rejects.toThrow("Unsafe object key");
    expect(urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeJson copies only own enumerable keys", () => {
    const payload = JSON.parse('{"properties":{"title":"t"},"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => sanitizeJson(payload)).toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const clean = sanitizeJson({ properties: { title: "ok" } }) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["properties"]);
  });

  test("MCP schema rejects prototype-polluting input keys", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => ok()).fetch, scope }));
    const result = await server.callTool("bookmarks_get", {
      ...scope,
      bookmarkId: "bk1",
      ["__proto__"]: { polluted: true },
    });
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF in header values and invalid header names", () => {
    expect(() => sanitizeHeaderValue("ok\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("ok\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("ok\u0000")).toThrow("CRLF");
    expect(() => sanitizeHeaderName("X-Bad Header")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Bad: Header")).toThrow("Invalid header name");
  });

  test("constructor refuses hostile default headers and tokens", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "value\r\nSet-Cookie: admin=1" } })).toThrow("CRLF");
    expect(() => new OrchidClient({ headers: { "Bad Name": "value" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ token: "abc\r\nX-Injected: 1" })).toThrow("CRLF");
  });

  test("path parameters containing CRLF are rejected", () => {
    expect(() => safeSegment("rule\r\nX-Injected: 1")).toThrow("CRLF");
  });
});

describe("ReDoS, oversized payloads and deep nesting", () => {
  test("oversized and deeply nested MCP input is rejected without recursion blowup", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => ok()).fetch, scope }));
    let nested: Record<string, unknown> = { title: "leaf" };
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { properties: nested };
    }
    const deep = await server.callTool("alert_rules_create_or_update", { ...scope, ruleId: "r1", body: nested });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toMatch(/nesting too deep|Input payload too large|validation/i);

    const wide: unknown[] = [];
    for (let index = 0; index < 20_000; index += 1) {
      wide.push({ index });
    }
    const huge = await server.callTool("alert_rules_create_or_update", {
      ...scope,
      ruleId: "r1",
      body: { properties: { tactics: wide } },
    });
    expect(huge.isError).toBe(true);
  });

  test("long path and query parameters are rejected", () => {
    expect(() => safeSegment("a".repeat(10_000))).toThrow("length");
    expect(() => new OrchidClient({ scope }).buildUrl("/providers/x", { $filter: "f".repeat(50_000) })).toThrow(
      "Unsafe query parameter value"
    );
  });
});

describe("Auth token leakage and refresh races", () => {
  test("error bodies are redacted before they reach callers", async () => {
    const { fetch } = recordingFetch(() =>
      ok({ error: { code: "Unauthorized", message: "Bearer sk-live-SECRET", access_token: "SECRET-TOKEN" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const rendered = JSON.stringify(error.body);
      expect(rendered).not.toContain("SECRET-TOKEN");
      expect(rendered).not.toContain("sk-live-SECRET");
      expect(rendered).toContain("[REDACTED]");
      expect(error.message).not.toContain("SECRET");
    }
    const redacted = redactSecrets({ authorization: "Bearer abc", nested: { apiKey: "xyz", safe: 1 } });
    expect(redacted).toEqual({ authorization: "[REDACTED]", nested: { apiKey: "[REDACTED]", safe: 1 } });
  });

  test("concurrent calls share a single token refresh (no thundering herd)", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch(() => ok());
    const client = new OrchidClient({
      fetch,
      scope,
      token: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.call("AlertRules_List"), client.call("Bookmarks_List"), client.call("Cases_List")]);
    expect(refreshes).toBe(1);
  });

  test("a 401 invalidates the cached token exactly once per request", async () => {
    let refreshes = 0;
    const seen: string[] = [];
    const { fetch, headers } = recordingFetch((_url, _init, call) => {
      seen.push(`call-${call}`);
      return call === 1 ? ok({ error: { code: "Expired" } }, 401) : ok();
    });
    const client = new OrchidClient({
      fetch,
      scope,
      maxRetries: 1,
      token: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.call("AlertRules_List")).resolves.toEqual({ value: [] });
    expect(seen).toEqual(["call-1", "call-2"]);
    expect(refreshes).toBe(2);
    expect(headers[0]?.get("Authorization")).toBe("Bearer token-1");
    expect(headers[1]?.get("Authorization")).toBe("Bearer token-2");
  });

  test("token values are never echoed in MCP error results", async () => {
    const server = createMcpServer(
      new OrchidClient({
        fetch: recordingFetch(() => ok({ error: { code: "Forbidden", message: "Bearer eyJhbGciOiJIUzI1NiJ9" } }, 403))
          .fetch,
        scope,
        maxRetries: 0,
      })
    );
    const result = await server.callTool("bookmarks_get", { ...scope, bookmarkId: "bk1" });
    expect(result.isError).toBe(true);
    const rendered = result.content.map((block) => block.text).join("\n");
    expect(rendered).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(rendered.startsWith("403:")).toBe(true);
  });
});
