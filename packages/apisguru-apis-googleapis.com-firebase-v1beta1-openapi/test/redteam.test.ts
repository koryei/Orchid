import { describe, expect, test } from "bun:test";
import {
  FirebaseClient,
  encodePathValue,
  jsonDepth,
  parseJsonLimited,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  serializeBody,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SECRET_TOKEN = "ya29.SUPER-SECRET-TOKEN-VALUE";

describe("red team: SSRF and origin override", () => {
  test("rejects non-http protocols and credential-bearing base URLs", () => {
    for (const baseUrl of [
      "javascript:alert(1)",
      "file:///etc/passwd",
      "data:text/html,<b>x</b>",
      "gopher://evil.test",
    ]) {
      const client = new FirebaseClient({ baseUrl });
      expect(() => client.buildUrl("/v1beta1/projects")).toThrow("Unsupported protocol");
    }
    const withCreds = new FirebaseClient({ baseUrl: "https://user:pass@firebase.googleapis.com" });
    expect(() => withCreds.buildUrl("/v1beta1/projects")).toThrow("Credentials in base URL");
  });

  test("host-like path parameters cannot override the configured origin", () => {
    const client = new FirebaseClient({ baseUrl: "https://firebase.googleapis.com" });
    expect(client.buildUrl("/v1beta1/{parent}/webApps", { parent: "projects/demo" }).origin).toBe(
      "https://firebase.googleapis.com"
    );
    for (const payload of [
      "projects/demo@evil.test",
      "//evil.test/x",
      "projects/demo#@evil.test",
      "projects/demo?x=@evil.test",
      "projects\\evil.test",
    ]) {
      let target: URL | null = null;
      try {
        target = client.buildUrl("/v1beta1/{parent}/webApps", { parent: payload });
      } catch {
        target = null;
      }
      if (target) {
        expect(target.origin).toBe("https://firebase.googleapis.com");
        expect(target.host).toBe("firebase.googleapis.com");
        expect(target.username).toBe("");
        expect(target.password).toBe("");
        expect(target.hash).toBe("");
      }
    }
  });

  test("traversal through the path table is refused before a URL is built", () => {
    const client = new FirebaseClient({ baseUrl: "https://firebase.googleapis.com" });
    expect(() => client.buildUrl("/v1beta1/{parent}/webApps", { parent: "projects/../secrets" })).toThrow(
      "Unsafe path parameter segment"
    );
    expect(() => client.buildUrl("/v1beta1/{parent}/webApps", { parent: "projects/%2e%2e/secrets" })).toThrow(
      "Unsafe path parameter segment"
    );
  });
});

describe("red team: path traversal", () => {
  test("refuses dot segments, encoded dots and encoded separators", () => {
    for (const payload of [
      "../../etc/passwd",
      "..",
      ".",
      "projects/%2e%2e/secrets",
      "projects/..%2f..%2fsecrets",
      "projects/%2fetc%2fpasswd",
      "projects\\..\\secrets",
    ]) {
      expect(() => encodePathValue(payload)).toThrow();
    }
  });

  test("refuses control characters, CRLF and over-long values", () => {
    expect(() => encodePathValue("projects/demo\r\nSet-Cookie: x=1")).toThrow("Unsafe character");
    expect(() => encodePathValue("projects/\u0000demo")).toThrow("Unsafe character");
    expect(() => encodePathValue("")).toThrow("Empty path parameter");
    expect(() => encodePathValue("a".repeat(4096))).toThrow("maximum length");
  });

  test("ordinary resource names still round-trip safely", () => {
    expect(encodePathValue("projects/demo/webApps/app 1")).toBe("projects/demo/webApps/app%201");
    const url = new FirebaseClient().buildUrl("/v1beta1/{name}", { name: "projects/demo/webApps/a1" });
    expect(url.pathname).toBe("/v1beta1/projects/demo/webApps/a1");
  });
});

describe("red team: prototype pollution", () => {
  test("drops __proto__, constructor and prototype keys from JSON bodies", () => {
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true},"constructor":{"x":1},"keep":1}');
    const sanitized = sanitizeJsonValue(polluted) as Record<string, unknown>;
    expect(Object.keys(sanitized)).toEqual(["keep"]);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(Object.getPrototypeOf(sanitized)).toBeNull();
  });

  test("serialised bodies never carry pollution keys", () => {
    const text = serializeBody(JSON.parse('{"a":{"__proto__":{"polluted":1}},"b":2}'));
    expect(text).toBe('{"a":{},"b":2}');
    expect(JSON.parse(text)).toEqual({ a: {}, b: 2 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluted path parameter maps cannot reach Object.prototype", () => {
    const params = JSON.parse('{"__proto__":"../../etc/passwd"}') as Record<string, string>;
    const client = new FirebaseClient();
    expect(() => client.buildUrl("/v1beta1/{name}", params)).toThrow("Missing required path parameter");
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF, NUL and control characters in header values", () => {
    expect(() => sanitizeHeaderValue("Bearer abc\r\nX-Injected: 1")).toThrow("control character");
    expect(() => sanitizeHeaderValue("Bearer abc\nX-Injected: 1")).toThrow("control character");
    expect(() => sanitizeHeaderValue("Bearer abc\u0000")).toThrow("control character");
    expect(() => sanitizeHeaderValue("Bearer abc\u0007")).toThrow("control character");
    expect(sanitizeHeaderValue("Bearer abc")).toBe("Bearer abc");
  });

  test("a hostile auth header is refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new FirebaseClient({
      fetch,
      maxRetries: 0,
      getAuthHeader: () => `Bearer ${SECRET_TOKEN}\r\nX-Evil: 1`,
    });
    const error = await client.listProjects({}).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET_TOKEN);
    }
    expect(calls).toHaveLength(0);
  });

  test("hostile custom headers and over-long tokens are refused", async () => {
    const { fetch, calls } = mockFetch();
    const headerClient = new FirebaseClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\r\nB: c" } });
    await expect(headerClient.listProjects({})).rejects.toThrow("control character");
    const longTokenClient = new FirebaseClient({ fetch, maxRetries: 0, getAuthHeader: () => "t".repeat(9000) });
    await expect(longTokenClient.listProjects({})).rejects.toThrow("maximum length");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("depth-limited JSON parsing refuses deeply nested documents", () => {
    const deep = "[".repeat(5000) + "]".repeat(5000);
    expect(jsonDepth(deep)).toBeGreaterThan(32);
    expect(() => parseJsonLimited(deep)).toThrow("nested too deeply");
    expect(parseJsonLimited('{"a":[1,2]}')).toEqual({ a: [1, 2] });
  });

  test("oversized documents are refused without being parsed", () => {
    expect(() => parseJsonLimited(`"${"a".repeat(2_000_000)}"`)).toThrow("maximum length");
    expect(() => serializeBody({ blob: "a".repeat(2_000_000) })).toThrow("maximum length");
    expect(() => serializeBody({ deep: JSON.parse("[".repeat(200) + "]".repeat(200)) })).toThrow(
      "nested too deeply"
    );
  });

  test("MCP schemas stay linear on adversarial input", () => {
    const server = createMcpServer(new FirebaseClient({ fetch: mockFetch().fetch }));
    const tool = server.tools.find((entry) => entry.name === "firebase_projects_searchApps");
    if (!tool) {
      throw new Error("searchApps tool missing");
    }
    const started = Date.now();
    const evil = `${"a".repeat(50_000)}${"!".repeat(50_000)}`;
    expect(tool.inputSchema.safeParse({ parent: evil }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "projects/demo", filter: evil }).success).toBe(false);
    const nested = JSON.parse('{"parent":"projects/demo","filter":{"a":{"b":{"c":1}}}}');
    expect(tool.inputSchema.safeParse(nested).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});
