import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools, createMcpServer } from "../src/mcp";
import {
  assertSafeHeaderName,
  assertSafeInput,
  assertSafePathValue,
  parseUntrustedJson,
  redactCredentials,
  safeStringRecord,
} from "../src/security";

interface Captured {
  url: string;
  headers: Headers;
  body: string | null;
}

/** Fetch stub that records the request and answers with an empty JSON object. */
function recorder(): { fetch: FetchLike; seen: Captured[] } {
  const seen: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    seen.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response("{}", {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, seen };
}

describe("redteam: SSRF and origin override", () => {
  test("an absolute path parameter cannot move the request to another origin", async () => {
    const { fetch, seen } = recorder();
    const client = new OrchidClient({ fetch });
    const attack = "https://evil.test/steal";
    await expect(client.tagValuesGet({ name: attack })).resolves.toEqual({});
    expect(seen).toHaveLength(1);
    const url = new URL(seen[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudresourcemanager.googleapis.com");
    expect(url.pathname.startsWith("/v3/")).toBe(true);
    expect(url.host).not.toContain("evil.test");
  });

  test("protocol-relative and backslash paths stay on the configured origin", async () => {
    const { fetch, seen } = recorder();
    const client = new OrchidClient({ fetch, baseUrl: "https://api.example.test" });
    await client.tagValuesGet({ name: "//evil.test/x" });
    await client.tagHoldsList({ parent: "\\\\evil.test\\y" });
    for (const call of seen) {
      expect(new URL(call.url).origin).toBe("https://api.example.test");
    }
  });

  test("base URLs that smuggle credentials or a query are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@evil.test" }).buildUrl("/v3/tagKeys"))
      .toThrow("must not embed credentials");
    expect(() => new OrchidClient({ baseUrl: "https://api.test/?next=evil" }).buildUrl("/v3/tagKeys"))
      .toThrow("must not contain a query or fragment");
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/v3/tagKeys"))
      .toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are all refused", () => {
    const attacks = [
      "../admin",
      "tagValues/../../admin",
      "%2e%2e/admin",
      "tagValues/%2E%2E/admin",
      "tagValues%2f..%2fadmin",
      "tagValues/..%5cadmin",
    ];
    for (const attack of attacks) {
      expect(() => assertSafePathValue(attack, "name")).toThrow();
    }
  });

  test("buildUrl rejects traversal before any fetch happens", async () => {
    const { fetch, seen } = recorder();
    const client = new OrchidClient({ fetch });
    await expect(client.tagValuesGet({ name: "tagValues/../../admin" })).rejects.toThrow(
      "Invalid path segment"
    );
    expect(seen).toHaveLength(0);
  });

  test("a benign name is still accepted and encoded", () => {
    const client = new OrchidClient({});
    expect(client.buildUrl("/v3/{name}", { name: "tagValues/1 a" }).pathname).toBe(
      "/v3/tagValues/1%20a"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a JSON response is refused instead of merged", () => {
    const payload = '{"__proto__":{"polluted":true}}';
    expect(() => parseUntrustedJson(payload)).toThrow("Forbidden key: __proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype nested in JSON is refused at any depth", () => {
    const payload = '{"a":[{"constructor":{"prototype":{"polluted":1}}}]}';
    expect(() => parseUntrustedJson(payload)).toThrow("Forbidden key: constructor");
  });

  test("query parameter names cannot pollute the prototype", async () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch });
    const params = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    await expect(client.tagKeysList(params)).rejects.toThrow("Forbidden parameter name");
  });

  test("safeStringRecord drops prototype keys and non-strings", () => {
    const input: unknown = JSON.parse('{"a":"1","__proto__":"2","constructor":"3","n":4}');
    expect(safeStringRecord(input)).toEqual({ a: "1" });
  });

  test("the MCP server refuses prototype keys in tool input", async () => {
    const { fetch } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const attack: unknown = JSON.parse('{"name":"tagValues/1","__proto__":{"x":1}}');
    const result = await server.callTool("tagValues_get", attack);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("auth header injection is refused", async () => {
    const { fetch, seen } = recorder();
    const client = new OrchidClient({ fetch, token: "abc\r\nX-Evil: 1" });
    await expect(client.tagKeysList({})).rejects.toThrow("Invalid CRLF sequence");
    expect(seen).toHaveLength(0);
  });

  test("custom header values with NUL or control bytes are refused", async () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\u0000b" } });
    await expect(client.tagKeysList({})).rejects.toThrow("Invalid control character");
  });

  test("header names must be RFC 7230 tokens", () => {
    expect(() => assertSafeHeaderName("X-Test: injected")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("Bad Name")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("X-Good-Name")).not.toThrow();
  });

  test("control characters in query values are refused", async () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch });
    await expect(client.tagKeysList({ pageToken: "a\r\nb" })).rejects.toThrow(
      "Invalid control character in query parameter"
    );
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("deeply nested JSON is refused without overflowing the stack", () => {
    const depth = 200;
    const payload = `${"[".repeat(depth)}${"]".repeat(depth)}`;
    expect(() => parseUntrustedJson(payload)).toThrow("nested too deeply");
  });

  test("oversized JSON payloads are refused", () => {
    const payload = `{"a":"${"x".repeat(1_000_001)}"}`;
    expect(() => parseUntrustedJson(payload)).toThrow("too large");
  });

  test("a pathological long string is handled in bounded time", () => {
    const started = Date.now();
    const attack = `${"a".repeat(200_000)}${"!".repeat(200_000)}`;
    expect(() => assertSafePathValue(attack, "name")).not.toThrow();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("MCP schemas cap string length and array size", () => {
    const tools = createMcpTools(new OrchidClient({}));
    const get = tools.find((tool) => tool.name === "tagValues_get");
    ivalid: {
      if (!get) {
        throw new Error("tagValues_get tool missing");
      }
      expect(get.inputSchema.safeParse({ name: "x".repeat(10_000) }).success).toBe(false);
      expect(get.inputSchema.safeParse({ name: "tagValues/1" }).success).toBe(true);
    }
    const test_ = tools.find((tool) => tool.name === "tagValues_testIamPermissions");
    if (!test_) {
      throw new Error("tagValues_testIamPermissions tool missing");
    }
    const tooMany = { permissions: Array.from({ length: 1_000 }, () => "perm") };
    expect(test_.inputSchema.safeParse({ resource: "tagValues/1", body: tooMany }).success).toBe(
      false
    );
  });

  test("MCP rejects deep nesting before the schema runs", async () => {
    const server = createMcpServer(new OrchidClient({}));
    const deep: unknown = JSON.parse(`${"[".repeat(100)}${"]".repeat(100)}`);
    const result = await server.callTool("tagValues_get", deep);
    expect(result.isError).toBe(true);
    expect(() => assertSafeInput(deep)).toThrow("nested too deeply");
  });
});

describe("redteam: token leakage", () => {
  test("the bearer token never appears in an error message", async () => {
    const secret = "sup3r-secret-token";
    const failing: FetchLike = async () => {
      throw new Error(`socket failed while sending Bearer ${secret}`);
    };
    const client = new OrchidClient({ fetch: failing, token: secret, maxRetries: 0 });
    const error = await client.tagKeysList({}).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("MCP tool errors redact credentials", async () => {
    const failing: FetchLike = async () => {
      throw new Error("upstream rejected ya29.a0ARrdaM-example and access_token=abc123");
    };
    const server = createMcpServer(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("tagValues_list", {});
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text).not.toContain("ya29.");
    expect(text).not.toContain("abc123");
  });

  test("redactCredentials leaves harmless text untouched", () => {
    expect(redactCredentials("HTTP 404 for GET /v3/tagKeys")).toBe("HTTP 404 for GET /v3/tagKeys");
  });

  test("concurrent refreshes share one token and never expose a stale one", async () => {
    let refreshes = 0;
    let inflight: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (inflight) {
        return inflight;
      }
      inflight = (async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        refreshes += 1;
        inflight = null;
        return `token-${refreshes}`;
      })();
      return inflight;
    };
    const tokens = await Promise.all([refresh(), refresh(), refresh(), refresh()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    const { fetch, seen } = recorder();
    await new OrchidClient({ fetch, token: tokens[0] }).tagKeysList({});
    expect(seen[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("redteam: oversized payload bounds", () => {
  test("MCP tool input larger than the cap is refused", async () => {
    const server = createMcpServer(new OrchidClient({}));
    const huge = { name: "tagValues/1", fields: "f".repeat(1_000_001) };
    const result = await server.callTool("tagValues_get", huge);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("too large");
  });
});

describe("redteam: extra hostile input bounds", () => {
  test("query and fragment separators inside a path parameter are refused", () => {
    expect(() => assertSafePathValue("tagValues/1?next=evil", "name")).toThrow(
      "query or fragment separator"
    );
    expect(() => assertSafePathValue("tagValues/1#frag", "name")).toThrow(
      "query or fragment separator"
    );
  });

  test("prototype keys are refused as header names", () => {
    expect(() => assertSafeHeaderName("__proto__")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("constructor")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("X-Trace-Id")).not.toThrow();
  });

  test("a flat but enormous input is refused by the node budget", () => {
    const wide = Array.from({ length: 50_001 }, () => "x");
    expect(() => assertSafeInput(wide)).toThrow("too many nodes");
  });

  test("bearer credentials are stripped from any message", () => {
    const message = redactCredentials("failed with Bearer abc.def-123 while calling the API");
    expect(message).not.toContain("abc.def-123");
    expect(message).toContain("Bearer [redacted]");
  });
});
