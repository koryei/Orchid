import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HealthcareClient,
  assertSafeJson,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, isSafePathValue } from "../src/mcp.js";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface Mock {
  readonly fetch: FetchLike;
  readonly calls: Captured[];
}

function mockFetch(responses: Array<{ status?: number; body?: string }> = []): Mock {
  const calls: Captured[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "{}", {
      status: next.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://healthcare.test";
const PARENT = "projects/p/locations/l";
const NAME = "projects/p/datasets/d";

async function catchAsync(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected the promise to reject");
}

function deepPayload(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let index = 0; index < depth; index += 1) node = { child: node };
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("a path parameter cannot rewrite the request origin", () => {
    const url = buildUrl(BASE, "/v1beta1/{parent}/datasets", { parent: "@evil.example/x" });
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("healthcare.test");
    expect(url.pathname.startsWith("/v1beta1/")).toBe(true);
    expect(() => buildUrl(BASE, "/v1beta1/{name}", { name: "//evil.example/x" })).toThrow("Empty path segment");
  });

  test("rejects non-http base URLs", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/{name}", { name: "x" })).toThrow("Unsupported protocol");
    expect(() => buildUrl("javascript:alert(1)", "/v1beta1/{name}", { name: "x" })).toThrow("Unsupported protocol");
    expect(() => buildUrl("ftp://evil.example", "/v1beta1/{name}", { name: "x" })).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded dots and encoded slashes", () => {
    for (const hostile of [
      "projects/p/../../admin",
      "projects/%2e%2e/admin",
      "projects/%2E%2E/admin",
      "projects/p%2fadmin",
      "projects/p\\admin",
      "./admin",
      "projects/p\r\n/admin",
    ]) {
      expect(isSafePathValue(hostile)).toBe(false);
    }
    expect(isSafePathValue(PARENT)).toBe(true);
    expect(() => buildUrl(BASE, "/v1beta1/{name}", { name: "projects/../admin" })).toThrow("Path traversal");
    expect(() => buildUrl(BASE, "/v1beta1/{name}", { name: "projects//admin" })).toThrow("Empty path segment");
  });

  test("a traversal attempt through an MCP tool never reaches the network", async () => {
    const server = mockFetch();
    const context = createToolContext({ baseUrl: BASE, fetch: server.fetch });
    const error = await catchAsync(() =>
      callTool("healthcare_messagesDelete", { name: "projects/p/../../admin" }, context)
    );
    expect(error).toBeInstanceOf(Error);
    expect(server.calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ keys in a JSON body", async () => {
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    expect(() => assertSafeJson(polluted)).toThrow("Unsafe object key");
    const server = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    await expect(client.datasetsCreate(PARENT, polluted)).rejects.toThrow("Unsafe object key");
    expect(server.calls.length).toBe(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects constructor.prototype payloads in MCP tool input", async () => {
    const nested = JSON.parse('{"data":{"constructor":{"prototype":{"polluted":1}}}}') as Record<string, unknown>;
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch().fetch });
    await expect(callTool("healthcare_messagesDelete", { name: NAME, body: nested }, context)).rejects.toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects prototype pollution through query parameters", () => {
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => buildUrl(BASE, "/v1beta1/{name}", { name: NAME }, query)).toThrow("Unsafe object key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in auth, custom headers and query values", async () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow("Unsafe characters");
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow("Unsafe characters");
    expect(() => createClient({ apiKey: "key\0" })).toThrow("Unsafe characters");
    const server = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    await expect(client.datasetsList(PARENT, { pageToken: "a\r\nX-Evil: 1" })).rejects.toThrow("Unsafe characters");
    expect(server.calls.length).toBe(0);
    await expect(
      client.messagesDelete(NAME, {}, { headers: { "X-Evil": "v\r\nInjected: 1" } })
    ).rejects.toThrow("Unsafe characters");
    expect(server.calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("rejects deeply nested and cyclic payloads", async () => {
    expect(() => assertSafeJson(deepPayload(500))).toThrow("nesting exceeds");
    const server = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    await expect(client.datasetsCreate(PARENT, deepPayload(500))).rejects.toThrow("nesting exceeds");
    expect(server.calls.length).toBe(0);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafeJson(cyclic)).toThrow("cycle");
    expect(() => assertSafeJson({ blob: "a".repeat(2_000_000) })).not.toThrow();
  });

  test("evaluates hostile path strings in linear time", () => {
    const hostile = ["p/../", "a\\", "%2e%2e/", "\r\n"].join("").repeat(4000);
    const started = Date.now();
    expect(isSafePathValue(hostile)).toBe(false);
    expect(isSafePathValue(PARENT)).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP schemas reject oversized path values and unsafe bodies", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.name === "healthcare_messagesDelete");
    const schema = tool?.inputSchema;
    if (!schema) throw new Error("missing tool schema");
    expect(schema.safeParse({ name: "x".repeat(5000) }).success).toBe(false);
    expect(schema.safeParse({ name: "projects/../admin" }).success).toBe(false);
    expect(schema.safeParse({ name: NAME, body: JSON.parse('{"__proto__":{"a":1}}') }).success).toBe(false);
    expect(schema.safeParse({ name: NAME, body: deepPayload(500) }).success).toBe(false);
    expect(schema.safeParse({ name: NAME }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  const SECRET = "ya29.super-secret-token";

  test("error messages never contain the access token", async () => {
    const server = mockFetch([
      { status: 403, body: JSON.stringify({ error: { code: 403, message: `bad token ${SECRET}` } }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, token: SECRET, baseDelayMs: 1 });
    const error = await catchAsync(() => client.datasetsList(PARENT));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).not.toContain(SECRET);
    expect(error.message).toContain("[redacted]");
  });

  test("concurrent 401 responses refresh the token exactly once", async () => {
    let valid = "fresh-0";
    let refreshes = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("authorization");
      if (header === `Bearer ${valid}`) {
        return new Response(JSON.stringify({ datasets: [] }), { status: 200 });
      }
      return new Response("{}", { status: 401 });
    };
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: fetchImpl,
      token: "stale",
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        valid = `fresh-${refreshes}`;
        return valid;
      },
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.datasetsList(PARENT)));
    expect(results.length).toBe(8);
    expect(refreshes).toBe(1);
    expect(client.accessToken).toBe("fresh-1");
  });

  test("a hostile refresher cannot inject headers or leak the old token", async () => {
    const server = mockFetch([{ status: 401 }]);
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: server.fetch,
      token: SECRET,
      baseDelayMs: 1,
      refreshToken: () => `${SECRET}\r\nX-Evil: 1`,
    });
    const error = await catchAsync(() => client.datasetsList(PARENT));
    expect(error.message).not.toContain(SECRET);
    expect(error.message).toContain("Unsafe characters");
    expect(server.calls.length).toBe(1);
  });
});
