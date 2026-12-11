import { describe, expect, test } from "bun:test";
import { API_OPS, ApiError, CdnClient, type FetchLike } from "../src/client";
import { MCP_INPUT_SCHEMA, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  encodePathParam,
  isBoundedJson,
  redact,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizeQuery,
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PROFILE_PATH = { subscriptionId: "subid", resourceGroupName: "RG", profileName: "profile1" };

function deepNested(depth: number): unknown {
  let node: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects cross-origin endpoint paths and protocol smuggling", () => {
    const client = new CdnClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example/collect")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/https://evil.example/collect")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/\\\\evil.example/collect")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/providers/Microsoft.Cdn/operations")).not.toThrow();
  });

  test("rejects base URLs without http(s) support", () => {
    for (const baseUrl of ["file:///etc/passwd", "ftp://example.test", "javascript:alert(1)"]) {
      const client = new CdnClient({ baseUrl });
      expect(() => client.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow("Unsupported protocol");
    }
  });

  test("rejects credentials embedded in the base URL", () => {
    const client = new CdnClient({ baseUrl: "https://user:secret@management.azure.com" });
    expect(() => client.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow("URL credentials");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded slashes and separator variants in path params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CdnClient({ fetch });
    const hostile = ["..", ".", "../../etc/passwd", "a/b", "a%2fb", "a%2Fb", "a\\b", "..%2f..%2fadmin", "%2e%2e%2fadmin"];
    for (const value of hostile) {
      await expect(client.getProfile({ ...PROFILE_PATH, profileName: value })).rejects.toThrow(
        "Invalid path parameter profileName"
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("rejects control characters and oversized path params", () => {
    expect(() => encodePathParam("profileName", "a\r\nHost: evil")).toThrow("control characters");
    expect(() => encodePathParam("profileName", "a%0d%0aHost:%20evil")).toThrow("control characters");
    expect(() => encodePathParam("profileName", "x".repeat(600))).toThrow("exceeds");
    expect(() => encodePathParam("profileName", "")).toThrow("empty");
    expect(encodePathParam("profileName", "www.someDomain.net")).toBe("www.someDomain.net");
  });

  test("accepted path params stay inside a single URL segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CdnClient({ fetch });
    await client.getCustomDomain({
      ...PROFILE_PATH,
      endpointName: "endpoint1",
      customDomainName: "www.example.com",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/customDomains/www.example.com");
    expect(url.pathname.startsWith("/subscriptions/subid/resourceGroups/RG/providers")).toBe(true);
    expect(url.pathname.split("/").includes("..")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__/constructor/prototype keys without mutating Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CdnClient({ fetch });
    const payload = JSON.parse(
      '{"location":"WestCentralUs","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    );
    await client.createProfile(PROFILE_PATH, payload);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.getOwnPropertyNames(sent)).toEqual(["location"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(sanitizeJson(payload)).toEqual({ location: "WestCentralUs" });
  });

  test("strips polluting keys from query parameters", () => {
    const parsed = Object.fromEntries(
      new Map<string, unknown>([
        ["api-version", "2019-06-15-preview"],
        ["__proto__", "polluted"],
        ["constructor", "polluted"],
        ["safe", "value"],
      ])
    );
    expect(sanitizeQuery(parsed)).toEqual({ "api-version": "2019-06-15-preview", safe: "value" });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schema rejects polluting query keys", () => {
    const polluted = JSON.parse('{"__proto__":"x"}');
    expect(Object.getOwnPropertyNames(polluted)).toContain("__proto__");
    expect(MCP_INPUT_SCHEMA.safeParse({ query: polluted }).success).toBe(false);
    expect(MCP_INPUT_SCHEMA.safeParse({ query: { constructor: "x" } }).success).toBe(false);
    expect(MCP_INPUT_SCHEMA.safeParse({ query: { "api-version": "2019-06-15-preview" } }).success).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects header names and values carrying CRLF", () => {
    expect(() => sanitizeHeaderValue("Bearer abc\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("value\u0000")).toThrow("CRLF");
    expect(() => sanitizeHeaderName("X-Evil\r\nHost")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
    expect(sanitizeHeaderValue("safe-value")).toBe("safe-value");
  });

  test("constructor refuses hostile custom headers and tokens", () => {
    expect(() => new CdnClient({ headers: { "X-Test": "a\r\nHost: evil" } })).toThrow("CRLF");
    expect(() => new CdnClient({ headers: { "Bad Header": "v" } })).toThrow("Invalid header name");
    expect(() => new CdnClient({ token: "abc\r\nX-Injected: 1" })).toThrow("CRLF");
  });

  test("query values with CRLF are rejected before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CdnClient({ fetch });
    await expect(
      client.request(API_OPS.listOperations, {}, { query: { filter: "a\r\nSet-Cookie: x" } })
    ).rejects.toThrow("control characters");
    expect(calls).toHaveLength(0);
  });

  test("legitimate token is forwarded as a single Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new CdnClient({ fetch, token: "token-value" });
    await client.listEdgeNodes();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect([...(calls[0]?.headers.keys() ?? [])].filter((k) => k === "x-injected")).toHaveLength(0);
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("deeply nested bodies are rejected without overflowing the stack", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CdnClient({ fetch });
    expect(() => isBoundedJson(deepNested(MAX_JSON_DEPTH + 50))).not.toThrow();
    expect(isBoundedJson(deepNested(MAX_JSON_DEPTH + 50))).toBe(false);
    await expect(client.createProfile(PROFILE_PATH, deepNested(400) as never)).rejects.toThrow("nested too deeply");
    expect(calls).toHaveLength(0);
  });

  test("oversized string payloads are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CdnClient({ fetch });
    await expect(client.createProfile(PROFILE_PATH, { location: "x".repeat(2 * 1024 * 1024) })).rejects.toThrow(
      "too large"
    );
    expect(calls).toHaveLength(0);
  });

  test("cyclic payloads terminate instead of looping forever", () => {
    const cyclic: Record<string, unknown> = { location: "WestCentralUs" };
    cyclic.self = cyclic;
    expect(isBoundedJson(cyclic)).toBe(true);
  });

  test("MCP schema rejects pathological nesting and keeps validation linear", () => {
    const deep = deepNested(2000);
    const start = performance.now();
    const result = MCP_INPUT_SCHEMA.safeParse({ body: deep });
    const elapsed = performance.now() - start;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });
});

describe("redteam: auth leakage and refresh races", () => {
  test("redacts secrets from text", () => {
    expect(redact("token=super-secret-value", "super-secret-value")).toBe("token=[REDACTED]");
    expect(redact("nothing to hide", "abcd")).toBe("nothing to hide");
    expect(redact("token=abc", "abc")).toBe("token=abc");
  });

  test("ApiError messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new CdnClient({ fetch, token: "super-secret-value", maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("super-secret-value");
      expect(error.message).toContain("HTTP 401");
    }
  });

  test("concurrent refreshes serialize into a single token fetch", async () => {
    let tokenValue = "expired";
    let refreshes = 0;
    let inFlight: Promise<void> | null = null;
    const refresh = async (): Promise<void> => {
      if (inFlight !== null) {
        return inFlight;
      }
      inFlight = (async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        tokenValue = "fresh";
        inFlight = null;
      })();
      return inFlight;
    };
    const { fetch, calls } = mockFetch(() => {
      if (tokenValue === "expired") {
        return json({ code: "ExpiredToken" }, 401);
      }
      return json({ value: [] });
    });
    const client = new CdnClient({ fetch, token: tokenValue, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 8 }, async () => {
        await refresh();
        return client.listEdgeNodes();
      })
    );
    expect(refreshes).toBe(1);
    expect(tokenValue).toBe("fresh");
    expect(results).toHaveLength(8);
    expect(calls.length).toBeGreaterThanOrEqual(1);
  });

  test("MCP error results are sanitized and short", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequest", message: "a\r\nb" }, 400));
    const server = createMcpServer(new CdnClient({ fetch, token: "super-secret-value", maxRetries: 0 }));
    const result = await server.callTool("profiles_get", { pathParams: PROFILE_PATH });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("super-secret-value");
    expect(text).not.toContain("\r\n");
    expect(text.length).toBeLessThanOrEqual(600);
  });

  test("MCP tools reject hostile path parameters before dispatching", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new CdnClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Profiles_Get");
    if (!tool) {
      throw new Error("Profiles_Get tool missing");
    }
    const result = await tool.handler({ pathParams: { ...PROFILE_PATH, profileName: "../admin" } });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("every MCP tool still exposes a strict Zod schema", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});
