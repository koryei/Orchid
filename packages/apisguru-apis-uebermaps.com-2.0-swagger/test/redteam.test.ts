import { describe, expect, test } from "bun:test";
import { UebermapsClient, fillPath, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, call: number) => Response): {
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
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function nest(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const next: Record<string, unknown> = {};
    cursor.child = next;
    cursor = next;
  }
  return root;
}

describe("red team: SSRF and origin override", () => {
  test("blocks protocol-relative, absolute, credential and escaping paths", () => {
    const client = new UebermapsClient({ baseUrl: "https://uebermaps.com/api/v2" });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/https://evil.example")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/@evil.example")).not.toThrow();
    expect(() => client.buildUrl("/../admin")).toThrow("traversal blocked");
    expect(() => client.buildUrl("/maps/../../admin")).toThrow("traversal blocked");
    expect(() => new UebermapsClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/maps")).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl("/maps").origin).toBe("https://uebermaps.com");
  });
});

describe("red team: path traversal", () => {
  test("rejects dot segments, encoded traversal, slashes and NUL in path parameters", () => {
    expect(() => fillPath("/attachments/{id}", { id: "../admin" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => fillPath("/attachments/{id}", { id: "%2e%2e%2fadmin" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => fillPath("/attachments/{id}", { id: "..%5c..%5cadmin" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => fillPath("/attachments/{id}", { id: ".." })).toThrow("Invalid path parameter");
    expect(() => fillPath("/attachments/{id}", { id: "1%00" })).toThrow("Invalid path parameter");
    expect(fillPath("/attachments/{id}", { id: "a b&c" })).toBe("/attachments/a%20b%26c");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in request bodies", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new UebermapsClient({ fetch, maxRetries: 0 });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.request("POST", "/maps", { body: polluted })).rejects.toThrow(
      "Unsafe payload key: __proto__"
    );
    const viaConstructor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<
      string,
      unknown
    >;
    await expect(client.request("POST", "/maps", { body: viaConstructor })).rejects.toThrow(
      "Unsafe payload key: constructor"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects prototype pollution keys in MCP tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new UebermapsClient({ fetch }));
    const payload = JSON.parse('{"id":1,"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    const result = await server.callTool("get_map", payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe input key");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects header splitting in names and values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new UebermapsClient({ fetch, maxRetries: 0 });
    await expect(
      client.request("GET", "/maps", { headers: { "X-Evil\r\nX-Injected": "1" } })
    ).rejects.toThrow("Invalid header name");
    await expect(
      client.request("GET", "/maps", { headers: { "X-Evil": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      client.request("GET", "/maps", { headers: { "X-Evil": "a\u0000b" } })
    ).rejects.toThrow("Invalid CRLF sequence");
    const injectedAuth = new UebermapsClient({ fetch, authToken: "tk\r\nX-Injected: 1" });
    await expect(injectedAuth.listMyMaps()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("red team: ReDoS and resource exhaustion", () => {
  test("rejects deeply nested tool input before schema evaluation", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new UebermapsClient({ fetch }));
    const result = await server.callTool("get_map", nest(40));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
  });

  test("rejects deeply nested request bodies", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new UebermapsClient({ fetch, maxRetries: 0 });
    await expect(client.request("POST", "/maps", { body: nest(100) })).rejects.toThrow(
      "Payload nesting too deep"
    );
  });

  test("caps oversized string fields in a bounded time", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new UebermapsClient({ fetch }));
    const search = tools.find((tool) => tool.name === "search_users");
    if (!search) {
      throw new Error("search_users tool missing");
    }
    const started = Date.now();
    const oversized = await search.handler({ q: "a".repeat(200_000) });
    const elapsed = Date.now() - started;
    expect(oversized.isError).toBe(true);
    expect(elapsed).toBeLessThan(2_000);
    expect(search.inputSchema.safeParse({ q: "a".repeat(2_048) }).success).toBe(true);
    expect(search.inputSchema.safeParse({ q: "a".repeat(2_049) }).success).toBe(false);
  });
});

describe("red team: token leakage and refresh races", () => {
  test("redacts credentials from tool error output", async () => {
    const failing: FetchLike = () => Promise.reject(new Error("Token token=super-secret-token"));
    const tools = createMcpTools(new UebermapsClient({ fetch: failing, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "get_map");
    if (!tool) {
      throw new Error("get_map tool missing");
    }
    const result = await tool.handler({ id: 1 });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("super-secret-token");
    expect(text).toContain("[REDACTED]");
  });

  test("coalesces concurrent token refreshes into a single flight", async () => {
    let calls = 0;
    const provider = (): Promise<string> => {
      calls += 1;
      const issued = calls;
      return new Promise((resolve) => {
        setTimeout(() => resolve(`tok-${issued}`), 5);
      });
    };
    const { fetch, calls: requests } = mockFetch(() => json({}));
    const client = new UebermapsClient({ fetch, tokenProvider: provider });
    await Promise.all([client.getMap(1), client.getUser(2), client.listMyMaps()]);
    expect(calls).toBe(1);
    expect(requests).toHaveLength(3);
    for (const recorded of requests) {
      expect(recorded.headers.get("Authorization")).toBe("Token token=tok-1");
    }
    await client.getMap(3);
    expect(calls).toBe(2);
  });

  test("clears the in-flight refresh after a failure so the next call retries", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "tok-ok";
    };
    const { fetch, calls } = mockFetch(() => json({ id: 1 }));
    const client = new UebermapsClient({ fetch, tokenProvider: provider, maxRetries: 0 });
    await expect(client.getMap(1)).rejects.toThrow("refresh failed");
    await expect(client.getMap(1)).resolves.toEqual({ id: 1 });
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Token token=tok-ok");
  });
});
