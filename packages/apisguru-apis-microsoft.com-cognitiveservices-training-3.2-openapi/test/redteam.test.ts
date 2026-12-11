import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type QueryRecord } from "../src/client";
import { HardenedClient } from "../src/hardened-client";
import { createHardenedMcpServer, createHardenedMcpTools } from "../src/mcp-hardening";
import { createTokenSource } from "../src/auth";
import { assertSafePath, redactText, safePathSegment, sanitizePayload } from "../src/security";

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const SECRET = "training-key-super-secret-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function hostile(payload: string): Record<string, unknown> {
  return JSON.parse(payload) as Record<string, unknown>;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol relative paths cannot switch the request origin", () => {
    const client = new HardenedClient({ baseUrl: "https://api.example.test/customvision" });
    const url = client.buildUrl("//evil.test/steal");
    expect(url.origin).toBe("https://api.example.test");
    expect(url.host).toBe("api.example.test");
  });

  test("absolute url injection through a path parameter is percent encoded", async () => {
    const server = mockFetch(() => json({ name: "tag" }));
    const client = new HardenedClient({ fetch: server.fetch });
    await client.getTag(PROJECT_ID, "https://evil.test/steal?x=1");
    const called = new URL(server.calls[0]?.url ?? "");
    expect(called.origin).toBe("https://southcentralus.api.cognitive.microsoft.com");
    expect(called.pathname).toContain("https%3A%2F%2Fevil.test");
    expect(called.searchParams.get("x")).toBeNull();
  });

  test("a base url carrying credentials is refused", () => {
    expect(() => new HardenedClient({ baseUrl: "https://user:pass@api.example.test" })).toThrow(
      "Credentials in the base URL are not allowed"
    );
  });

  test("non http protocols are refused", () => {
    expect(() => new HardenedClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/domains")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal", () => {
  test("encoded dot segments are refused", () => {
    expect(() => assertSafePath("/projects/%2e%2e/%2e%2e/admin")).toThrow("Path traversal blocked");
    expect(() => assertSafePath("/projects/../admin")).toThrow("Path traversal blocked");
    expect(() => assertSafePath("/projects/./admin")).toThrow("Path traversal blocked");
  });

  test("encoded slashes inside a segment cannot create new segments", async () => {
    const server = mockFetch(() => json({ name: "tag" }));
    const client = new HardenedClient({ fetch: server.fetch });
    await client.getTag(PROJECT_ID, "..%2f..%2fadmin");
    const called = new URL(server.calls[0]?.url ?? "");
    expect(called.pathname).not.toContain("/../");
    expect(called.pathname.startsWith("/customvision/v3.2/training/projects/")).toBe(true);
  });

  test("dot-only path parameters and control characters are refused", () => {
    expect(() => safePathSegment("..")).toThrow("Invalid path segment");
    expect(() => safePathSegment(".")).toThrow("Invalid path segment");
    expect(() => safePathSegment("a\nb")).toThrow("Invalid control character");
  });

  test("a CRLF inside a path parameter never reaches the request line", async () => {
    const server = mockFetch(() => json({ name: "tag" }));
    const client = new HardenedClient({ fetch: server.fetch });
    await expect(client.getTag(PROJECT_ID, "tag\r\nX-Evil: 1")).rejects.toThrow("Invalid control character");
    expect(server.calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("hostile JSON keys are stripped from a request body", async () => {
    const server = mockFetch(() => json({ name: "Renamed" }));
    const client = new HardenedClient({ fetch: server.fetch });
    const body = hostile('{"name":"Renamed","__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}}}');
    await client.updateProject(PROJECT_ID, body);
    const sent = JSON.parse(server.calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent.name).toBe("Renamed");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent, "constructor")).toBe(false);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });

  test("nested prototype keys are stripped while real data is preserved", () => {
    const dirty = hostile('{"a":{"__proto__":{"x":1},"keep":2},"b":[{"prototype":{"y":1},"z":3}]}');
    const clean = sanitizePayload(dirty) as Record<string, unknown>;
    expect(clean).toEqual({ a: { keep: 2 }, b: [{ z: 3 }] });
  });

  test("query bags cannot pollute the URL parameters with prototype keys", () => {
    const query = hostile('{"__proto__":"polluted","constructor":"x","take":5}') as QueryRecord;
    const client = new HardenedClient({ baseUrl: "https://api.example.test" });
    const url = client.buildUrl("/projects", query);
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("constructor")).toBeNull();
    expect(url.searchParams.get("take")).toBe("5");
  });

  test("the MCP hardened server neutralises prototype keys before the handler runs", async () => {
    const server = mockFetch(() => json([]));
    const mcp = createHardenedMcpServer(new OrchidClient({ fetch: server.fetch }));
    const payload = hostile(`{"projectId":"${PROJECT_ID}","__proto__":{"polluted":true}}`);
    const result = await mcp.callTool("get_tags", payload);
    expect(result.isError).toBeUndefined();
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.url).not.toContain("polluted");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header is refused before fetch", () => {
    const server = mockFetch(() => json([]));
    expect(() => new HardenedClient({ fetch: server.fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(server.calls).toHaveLength(0);
  });

  test("CRLF in the api key is refused before fetch", async () => {
    const server = mockFetch(() => json([]));
    const client = new HardenedClient({ fetch: server.fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(client.getDomains()).rejects.toThrow("Invalid CRLF sequence");
    expect(server.calls).toHaveLength(0);
  });

  test("header names with separators are refused", () => {
    expect(() => new HardenedClient({ headers: { "X Bad: Name": "v" } })).toThrow("Invalid header name");
  });

  test("clean headers still travel on the wire", async () => {
    const server = mockFetch(() => json([]));
    const client = new HardenedClient({ fetch: server.fetch, headers: { "X-Trace": "ok" }, apiKey: SECRET });
    await client.getDomains();
    expect(server.calls[0]?.headers.get("X-Trace")).toBe("ok");
    expect(server.calls[0]?.headers.get("Training-Key")).toBe(SECRET);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("a deeply nested payload is rejected before schema validation", async () => {
    let nested: unknown = "leaf";
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { child: nested };
    }
    const server = mockFetch(() => json([]));
    const mcp = createHardenedMcpServer(new OrchidClient({ fetch: server.fetch }));
    const started = performance.now();
    const result = await mcp.callTool("get_tags", { projectId: PROJECT_ID, iterationId: nested });
    expect(performance.now() - started).toBeLessThan(1000);
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("an oversized string is rejected quickly", () => {
    const huge = "a".repeat(200000);
    const server = mockFetch(() => json([]));
    const tools = createHardenedMcpTools(new OrchidClient({ fetch: server.fetch }));
    const found = tools.find((entry) => entry.name === "get_tags");
    expect(found).toBeDefined();
    if (!found) {
      return;
    }
    const parsed = found.inputSchema.safeParse({ projectId: huge });
    expect(parsed.success).toBe(false);
    expect(server.calls).toHaveLength(0);
  });

  test("a valid payload still passes the bounded schema", () => {
    const server = mockFetch(() => json([]));
    const tools = createHardenedMcpTools(new OrchidClient({ fetch: server.fetch }));
    const found = tools.find((entry) => entry.name === "get_tags");
    expect(found?.inputSchema.safeParse({ projectId: PROJECT_ID }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error text never contains the training key", async () => {
    const server = mockFetch(() => json({ code: "Unauthorized", echo: SECRET }, 401));
    const client = new HardenedClient({ fetch: server.fetch, apiKey: SECRET, maxRetries: 0 });
    const error = await client.getDomains().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
  });

  test("redactText masks credential shaped fragments", () => {
    expect(redactText(`Training-Key: ${SECRET}`)).not.toContain(SECRET);
    expect(redactText("Authorization: Bearer abc123")).not.toContain("abc123");
    expect(redactText("nothing to hide")).toBe("nothing to hide");
  });

  test("concurrent refresh callers share exactly one exchange", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { token: `token-${refreshes}`, expiresInMs: 1000 };
    });
    const tokens = await Promise.all([source.get(), source.get(), source.get(), source.get()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a refresh started before invalidate cannot repopulate the cache", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { token: `token-${refreshes}`, expiresInMs: 1000 };
    });
    const stale = source.get();
    source.invalidate();
    await stale;
    expect(source.current).toBeUndefined();
    expect(await source.get()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("invalidate during a race keeps later callers on the fresh token", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      return { token: `token-${refreshes}` };
    });
    const first = source.get();
    const second = source.get();
    source.invalidate();
    const third = source.get();
    await Promise.all([first, second]);
    expect(await third).toBe("token-2");
    expect(source.current).toBe("token-2");
  });
});
