import { describe, expect, test } from "bun:test";
import {
  AndroidPublisherClient,
  assertSafePayload,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { TokenSource } from "../src/auth";

const SECRET = "ya29.SECRET-ACCESS-TOKEN";

function okFetch(): (input: string | URL | Request, init?: RequestInit) => Promise<Response> {
  return async () => new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
}

function toolByName(name: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (tool === undefined) {
    throw new Error(`missing MCP tool ${name}`);
  }
  return tool;
}

describe("redteam: SSRF and origin override", () => {
  test("a path parameter cannot rewrite the request origin", () => {
    const client = new AndroidPublisherClient({ fetch: okFetch() });
    const attacks = [
      "https://evil.test",
      "//evil.test/x",
      "com.example.app@evil.test",
      "?redirect=https://evil.test",
      "#@evil.test",
    ];
    const blocked = attacks.filter((value) => {
      try {
        client.buildUrl("/{packageName}/edits", { packageName: value });
        return false;
      } catch {
        return true;
      }
    });
    expect(blocked).toContain("//evil.test/x");
    const url = client.buildUrl("/{packageName}/edits", { packageName: "com.example.app" });
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname.startsWith("/androidpublisher/v2/applications/")).toBe(true);
  });

  test("a hostile base URL cannot smuggle credentials or a foreign host", () => {
    const client = new AndroidPublisherClient({
      baseUrl: "https://user:pass@evil.test/androidpublisher",
      fetch: okFetch(),
    });
    const url = client.buildUrl("/{packageName}/edits", { packageName: "com.example.app" });
    expect(url.host).toBe("evil.test");
    expect(url.username).toBe("");
    expect(url.password).toBe("");
    expect(() => new AndroidPublisherClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new AndroidPublisherClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and mixed traversal sequences are refused", () => {
    const attacks = [
      "../secret",
      "..%2fsecret",
      "%2e%2e/secret",
      "%2E%2E%2Fsecret",
      "a/../../etc/passwd",
      "a\\..\\b",
    ];
    for (const value of attacks) {
      expect(() => sanitizePathParam(value)).toThrow("Unsafe path parameter");
    }
    expect(sanitizePathParam("%252e%252e")).toBe("%25252e%25252e");
    expect(sanitizePathParam("de-AT")).toBe("de-AT");
  });

  test("the MCP schema refuses traversal before any network call", async () => {
    let hits = 0;
    const server = createMcpServer(
      new AndroidPublisherClient({
        fetch: async () => {
          hits += 1;
          return new Response("{}", { status: 200 });
        },
      })
    );
    for (const sku of ["../../etc/passwd", "a/b", "%2e%2e%2f", "a\\b", "a\u0000b"]) {
      const result = await server.callTool("inappproducts_get", { packageName: "com.example.app", sku });
      expect(result.isError).toBe(true);
    }
    expect(hits).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in a JSON body are rejected before the request", async () => {
    const seen: string[] = [];
    const client = new AndroidPublisherClient({
      fetch: async (_input, init) => {
        seen.push(String(init?.body ?? ""));
        return new Response("{}", { status: 200 });
      },
    });
    const polluted = JSON.parse("{\"id\":\"e1\",\"__proto__\":{\"admin\":true}}") as unknown;
    await expect(client.editsInsert("com.example.app", polluted as never)).rejects.toThrow("Unsafe payload key");
    const nested = JSON.parse("{\"a\":{\"constructor\":{\"prototype\":{\"admin\":true}}}}") as unknown;
    await expect(client.editsInsert("com.example.app", nested as never)).rejects.toThrow("Unsafe payload key");
    expect(seen).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("polluting query keys are rejected", () => {
    const client = new AndroidPublisherClient({ fetch: okFetch() });
    const query = JSON.parse("{\"__proto__\":\"x\"}") as Record<string, string>;
    expect(() => client.buildUrl("/{packageName}/reviews", { packageName: "com.example.app" }, query)).toThrow(
      "Unsafe query key"
    );
  });

  test("the MCP body schema refuses polluting keys", async () => {
    const server = createMcpServer(new AndroidPublisherClient({ fetch: okFetch() }));
    const polluted = JSON.parse("{\"packageName\":\"com.example.app\",\"body\":{\"__proto__\":{\"admin\":true}}}") as unknown;
    const result = await server.callTool("edits_insert", polluted);
    expect(result.isError).toBe(true);
    const clean = await server.callTool("edits_insert", {
      packageName: "com.example.app",
      body: { id: "e1" },
    });
    expect(clean.isError).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values cannot inject a second header", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid control character");
    expect(sanitizeHeaderValue("Bearer abc.def")).toBe("Bearer abc.def");
  });

  test("an injected token or custom header aborts before fetch", async () => {
    let hits = 0;
    const fetchImpl = async (): Promise<Response> => {
      hits += 1;
      return new Response("{}", { status: 200 });
    };
    const tokenClient = new AndroidPublisherClient({
      fetch: fetchImpl,
      accessToken: `${SECRET}\r\nX-Admin: true`,
      maxRetries: 0,
    });
    await expect(tokenClient.editsGet("com.example.app", "e1")).rejects.toThrow("Invalid CRLF sequence");
    const headerClient = new AndroidPublisherClient({
      fetch: fetchImpl,
      headers: { "X-Trace\r\nX-Admin": "1" },
      maxRetries: 0,
    });
    await expect(headerClient.editsGet("com.example.app", "e1")).rejects.toThrow("Invalid CRLF sequence");
    expect(hits).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested JSON is refused instead of overflowing the stack", async () => {
    const client = new AndroidPublisherClient({ fetch: okFetch(), maxRetries: 0 });
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.editsInsert("com.example.app", deep as never)).rejects.toThrow(
      "Payload exceeds the maximum nesting depth"
    );
    expect(() => assertSafePayload([[[[{}]]]])).not.toThrow();
  });

  test("a huge string or a huge node count is refused quickly", async () => {
    const client = new AndroidPublisherClient({ fetch: okFetch(), maxRetries: 0 });
    const huge = { listing: "x".repeat(9_000) };
    await expect(client.editsInsert("com.example.app", huge as never)).rejects.toThrow(
      "Payload string exceeds the maximum length"
    );
    const wide = { items: Array.from({ length: 25_000 }, () => 1) };
    const started = performance.now();
    await expect(client.editsInsert("com.example.app", wide as never)).rejects.toThrow(
      "Payload exceeds the maximum node count"
    );
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  test("an adversarial language or package name is rejected without backtracking", () => {
    const tool = toolByName("edits_listings_get");
    const started = performance.now();
    for (const attack of [`de-${"9".repeat(5_000)}`, `${"a".repeat(5_000)}!`]) {
      const parsed = tool.inputSchema.safeParse({
        packageName: "com.example.app",
        editId: "e1",
        language: attack,
      });
      expect(parsed.success).toBe(false);
    }
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("error messages never contain the access token", async () => {
    const client = new AndroidPublisherClient({
      accessToken: SECRET,
      maxRetries: 0,
      fetch: async () => new Response(JSON.stringify({ error: "denied" }), { status: 401 }),
    });
    const error = await client.editsGet("com.example.app", "e1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("401");
    }
    const server = createMcpServer(client);
    const result = await server.callTool("edits_get", { packageName: "com.example.app", editId: "e1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });

  test("a concurrent 401 burst rotates the token exactly once", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      initialToken: "stale",
      refresh: async () => {
        refreshes += 1;
        await Bun.sleep(5);
        return { token: "rotated", expiresInMs: 60_000 };
      },
    });
    const results = await Promise.all(Array.from({ length: 12 }, () => source.invalidate("stale")));
    expect(new Set(results)).toEqual(new Set(["rotated"]));
    expect(refreshes).toBe(1);
    expect(source.current).toBe("rotated");
  });

  test("a failed refresh leaks no token and recovers on the next call", async () => {
    let attempts = 0;
    const source = new TokenSource({
      initialToken: SECRET,
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("invalid_grant");
        }
        return { token: "fresh", expiresInMs: 1_000 };
      },
    });
    const failure = await source.invalidate(SECRET).catch((err: unknown) => err);
    expect(failure instanceof Error).toBe(true);
    if (failure instanceof Error) {
      expect(failure.message).not.toContain(SECRET);
    }
    expect(await source.getToken()).toBe("fresh");
    expect(attempts).toBe(2);
  });
});
