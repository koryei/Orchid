import { describe, expect, test } from "bun:test";
import { ArtifactRegistryClient, DEFAULT_BASE_URL, buildUrl, encodeResourcePath } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import { assertBoundedTree, assertNoUnsafeKeys, redactSecret, sanitizeJson } from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockTransport(responder: (call: RecordedCall, index: number) => Response | Promise<Response>): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeClient(fetchImpl: typeof globalThis.fetch, token = "test-token"): ArtifactRegistryClient {
  return new ArtifactRegistryClient({ token, fetch: fetchImpl, maxRetries: 0, baseDelayMs: 1, timeoutMs: 5_000 });
}

function bodyText(body: BodyInit | null | undefined): string {
  if (body instanceof ArrayBuffer) {
    return new TextDecoder().decode(new Uint8Array(body));
  }
  return String(body);
}

const PARENT = "projects/p1/locations/us-central1/repositories/repo1";
const BASE = DEFAULT_BASE_URL;

describe("redteam: SSRF and origin override", () => {
  test("a resource name carrying userinfo cannot move the request origin", () => {
    const url = buildUrl(BASE, "/v1/{name}", { name: "user:pass@evil.example.com/steal" });
    const parsed = new URL(url);
    expect(parsed.origin).toBe(BASE);
    expect(parsed.host).toBe("artifactregistry.googleapis.com");
    expect(parsed.username).toBe("");
    expect(parsed.password).toBe("");
  });

  test("an absolute URL smuggled into a path parameter is refused", () => {
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "https://evil.example.com/steal" })).toThrow(
      /Unsafe path parameter segment/
    );
  });

  test("a scheme-like prefix stays inside the configured origin", () => {
    const parsed = new URL(buildUrl(BASE, "/v1/{name}", { name: "https:evil.example.com/steal" }));
    expect(parsed.origin).toBe(BASE);
    expect(parsed.pathname).toBe("/v1/https:evil.example.com/steal");
  });

  test("a protocol-relative path parameter is rejected outright", () => {
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "//evil.example.com/steal" })).toThrow(
      /Unsafe path parameter segment/
    );
  });

  test("a base URL with embedded credentials or a non-http scheme is rejected", () => {
    expect(() => buildUrl("https://user:pass@artifactregistry.googleapis.com", "/v1/{name}", { name: "x" })).toThrow(
      /must not embed credentials/
    );
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow(/Unsupported protocol/);
    expect(() => buildUrl("javascript:alert(1)", "/v1/{name}", { name: "x" })).toThrow(/Unsupported protocol/);
  });
});

describe("redteam: path traversal", () => {
  test("plain, percent-encoded and double-encoded dot segments are all refused", () => {
    expect(() => encodeResourcePath("projects/../admin")).toThrow(/Unsafe path parameter segment/);
    expect(() => encodeResourcePath("projects/%2e%2e/admin")).toThrow(/Unsafe path parameter segment/);
    expect(() => encodeResourcePath("projects/%2E%2E/admin")).toThrow(/Unsafe path parameter segment/);
    expect(() => encodeResourcePath("projects/%252e%252e/admin")).toThrow(/Unsafe path parameter segment/);
  });

  test("encoded slashes and backslashes cannot forge a new segment", () => {
    expect(() => encodeResourcePath("projects/p1%2f..%2fadmin")).toThrow(/encoded slash/);
    expect(() => encodeResourcePath("projects\\..\\admin")).toThrow(/backslash/);
  });

  test("a traversal attempt through the client never reaches fetch", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.listTags(`${PARENT}/../../../admin`)).rejects.toThrow(/Unsafe path parameter segment/);
    expect(calls).toHaveLength(0);
  });

  test("an oversized path parameter is refused before any regex work", () => {
    expect(() => encodeResourcePath("a".repeat(9_000))).toThrow(/maximum length/);
  });

  test("a large hostile path is handled in linear time", () => {
    const hostile = `${"a/".repeat(1_000)}..`;
    const started = performance.now();
    expect(() => encodeResourcePath(hostile)).toThrow(/Unsafe path parameter segment/);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are stripped from JSON bodies", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"pwned":"yes"}},"version":"v1"}'
    );
    await client.createTag(PARENT, hostile);
    const sent = JSON.parse(bodyText(calls[0]?.body)) as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["version"]);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(({} as Record<string, unknown>)["pwned"]).toBeUndefined();
  });

  test("sanitizeJson drops hostile keys at every depth", () => {
    const nested = JSON.parse('{"a":{"__proto__":{"deep":"yes"},"b":[{"constructor":{"x":1}}]}}');
    const clean = sanitizeJson(nested) as Record<string, Record<string, unknown>>;
    expect(Object.keys(clean["a"] ?? {})).toEqual(["b"]);
  });

  test("a polluting query parameter name is refused", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const hostileQuery = JSON.parse('{"__proto__":{"polluted":"yes"}}');
    await expect(client.listTags(PARENT, hostileQuery)).rejects.toThrow(/unsafe query parameter name/);
    expect(calls).toHaveLength(0);
  });

  test("MCP arguments carrying a polluting key are refused", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const tool = MCP_TOOLS_BY_NAME.get("artifactregistry_repositories_list");
    expect(tool).toBeDefined();
    await expect(
      callMcpTool("artifactregistry_repositories_list", JSON.parse('{"parent":"p","__proto__":{"x":1}}'), client)
    ).rejects.toThrow();
    expect(() => assertNoUnsafeKeys(JSON.parse('{"a":{"prototype":{"x":1}}}'))).toThrow(/unsafe argument key/);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("a bearer token containing CRLF cannot inject an extra header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new ArtifactRegistryClient({
      fetch,
      maxRetries: 0,
      token: "abc\r\nX-Injected: 1",
    });
    await expect(client.listLocations("projects/p1")).rejects.toThrow(/CR or LF/);
    expect(calls).toHaveLength(0);
  });

  test("a header name containing CRLF or separators is rejected", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new ArtifactRegistryClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Bad\r\nInjected: 1": "1" },
    });
    await expect(client.listLocations("projects/p1")).rejects.toThrow(/Invalid header name/);
    expect(calls).toHaveLength(0);
  });

  test("a path parameter containing CRLF is rejected", () => {
    expect(() => encodeResourcePath("projects/p1\r\nX-Injected: 1")).toThrow(/CR or LF/);
    expect(() => buildUrl(BASE, "/v1/{name}\r\nX-Injected: 1", { name: "p1" })).toThrow(/CR or LF/);
  });
});

describe("redteam: denial of service budgets", () => {
  test("deeply nested JSON bodies are refused", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i++) {
      deep = { a: deep };
    }
    await expect(client.createTag(PARENT, deep as never)).rejects.toThrow(/maximum nesting depth/);
  });

  test("oversized strings and arrays are refused", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.createTag(PARENT, { name: "n".repeat(9_000) })).rejects.toThrow(/maximum length/);
    expect(() => sanitizeJson({ names: new Array(2_000).fill("x") })).toThrow(/maximum length/);
  });

  test("the MCP argument tree is bounded before schema validation", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i++) {
      deep = { a: deep };
    }
    await expect(callMcpTool("artifactregistry_repositories_list", deep, client)).rejects.toThrow(
      /maximum nesting depth/
    );
    expect(() => assertBoundedTree({ ok: "fine" })).not.toThrow();
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("the access token never appears in a transport error message", async () => {
    const secret = "leak-me-please-123";
    const { fetch } = mockTransport(() => jsonResponse(500, { error: { message: "boom" } }));
    const client = makeClient(fetch, secret);
    const err = await client.listTags(PARENT).catch((e: unknown) => e);
    const message = err instanceof Error ? err.message : String(err);
    expect(message).not.toContain(secret);
    expect(message).toContain("HTTP 500");
  });

  test("credential query parameters are redacted in error messages", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { error: { message: "unauthorized" } }));
    const client = makeClient(fetch);
    const err = await client.listTags(PARENT, { access_token: "super-secret-value" }).catch((e: unknown) => e);
    const message = err instanceof Error ? err.message : String(err);
    expect(message).not.toContain("super-secret-value");
    expect(message).toContain("access_token");
    expect(redactSecret("token abcdef leaked", "abcdef")).not.toContain("abcdef");
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    const client = new ArtifactRegistryClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([1, 2, 3, 4, 5].map(() => client.listLocations("projects/p1")));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});
