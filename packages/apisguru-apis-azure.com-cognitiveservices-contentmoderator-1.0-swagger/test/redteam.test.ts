import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, redactSecrets, type FetchLike } from "../src/client";
import { MCP_TOOLS, assertSafeInput, createMcpServer, redactMessage } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Asserts that a call fails fast with the expected message, whether the
 * rejection arrives synchronously (path building) or as a rejected promise.
 */
async function expectFails(run: () => unknown, message: string): Promise<void> {
  let caught: unknown = null;
  try {
    await run();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Error);
  expect(caught instanceof Error ? caught.message : "").toContain(message);
}

describe("red-team: SSRF and origin override", () => {
  test("rejects base urls carrying credentials and keeps protocol relative paths on origin", () => {
    const credentialed = new OrchidClient({ baseUrl: "https://user:pass@azure.local" });
    expect(() => credentialed.buildUrl("/contentmoderator/lists/v1.0/imagelists")).toThrow(
      "URL credentials are not allowed"
    );
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    const url = client.buildUrl("//attacker.test/contentmoderator/lists/v1.0/imagelists");
    expect(url.origin).toBe("https://azure.local");
    expect(url.host).toBe("azure.local");
    const next = client.buildUrl("/contentmoderator/lists/v1.0/imagelists", { next: "https://attacker.test" });
    expect(next.origin).toBe("https://azure.local");
  });

  test("rejects non-http protocols and backslash authority confusion", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://azure.local" });
    expect(() => ftp.buildUrl("/contentmoderator/lists/v1.0/imagelists")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/contentmoderator\\@attacker.test/lists")).toThrow("backslashes are not allowed");
    expect(() => client.buildUrl("/contentmoderator/../admin")).toThrow("dot segments are not allowed");
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("rejects ../, encoded traversal and encoded slashes in list Id", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: 1 }));
    const client = new OrchidClient({ fetch });
    for (const listId of ["../../admin", "..%2Fadmin", "a/b", "a\\b", "%2e%2e/admin"]) {
      await expectFails(() => client.listManagementImageListsGetDetails({ listId }), "Invalid path");
    }
    expect(calls).toHaveLength(0);
  });

  test("encodes dots so an encoded traversal cannot be re-decoded upstream", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: 1 }));
    const client = new OrchidClient({ fetch });
    await client.listManagementTermDeleteTerm({ listId: "10", term: "a.b", language: "eng" });
    const path = new URL(calls[0]?.url ?? "").pathname;
    expect(path).toBe("/contentmoderator/lists/v1.0/termlists/10/terms/a%2Eb");
    expect(path.includes("..")).toBe(false);
  });

  test("rejects control characters and empty path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expectFails(() => client.reviewsGetReview({ teamName: "team\r\nX", reviewId: "r1" }), "Invalid control character");
    await expectFails(() => client.reviewsGetReview({ teamName: "", reviewId: "r1" }), "Missing required path parameter");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: 1 }));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"Name":"x","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expectFails(() => client.listManagementImageListsCreate(polluted), "Forbidden JSON key: __proto__");
    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    await expectFails(() => client.listManagementImageListsCreate(ctor), "Forbidden JSON key: constructor");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schemas reject prototype polluting input before parsing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const polluted = JSON.parse('{"body":{"__proto__":{"Name":"evil"}}}') as Record<string, unknown>;
    const result = await server.callTool("list_management_term_lists_create", polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden input key: __proto__");
    expect(assertSafeInput({ a: { b: { leaf: "ok" } } })).toBeNull();
    const hostile = JSON.parse('{"a":{"constructor":{"prototype":{}}}}') as Record<string, unknown>;
    expect(assertSafeInput(hostile)).toBe("Forbidden input key: constructor");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF and control characters in correlation ids and header values", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expectFails(
      () => client.listManagementImageListsGetAll({ correlationId: "abc\r\nX-Injected: 1" }),
      "Invalid CRLF sequence"
    );
    await expectFails(
      () => client.listManagementImageListsGetAll({ correlationId: "abc\u0000def" }),
      "Invalid control character"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in configured headers and subscription keys", async () => {
    const { fetch } = mockFetch(() => json([]));
    const headerClient = new OrchidClient({ fetch, headers: { "X-Test": "ok\r\nX-Evil: 1" } });
    await expectFails(() => headerClient.listManagementImageListsGetAll(), "Invalid CRLF sequence");
    const keyClient = new OrchidClient({ fetch, subscriptionKey: "key\nX-Evil: 1" });
    await expectFails(() => keyClient.listManagementImageListsGetAll(), "Invalid CRLF sequence");
  });
});

describe("red-team: ReDoS and oversized payload defence", () => {
  test("rejects oversized strings and arrays in MCP schemas", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const huge = await server.callTool("text_moderation_detect_language", { text: "a".repeat(9000) });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text).toContain("Invalid input");
    const many = await server.callTool("reviews_create_reviews", {
      teamName: "t",
      body: Array.from({ length: 300 }, (_entry, index) => ({
        Content: `c${index}`,
        ContentId: `id${index}`,
        Type: "Text",
      })),
    });
    expect(many.isError).toBe(true);
  });

  test("rejects deeply nested payloads without stack overflow", async () => {
    let nested: Record<string, unknown> = { leaf: "x" };
    for (let index = 0; index < 40; index += 1) {
      nested = { child: nested };
    }
    expect(assertSafeInput(nested)).toBe("Input exceeds the maximum nesting depth");
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("list_management_image_lists_create", { body: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum nesting depth");
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("shares one in-flight token refresh across concurrent requests", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "rotating-token";
      },
    });
    await Promise.all(Array.from({ length: 6 }, () => client.listManagementImageListsGetAll()));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(6);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer rotating-token");
    }
  });

  test("redacts bearer tokens and subscription keys from messages", () => {
    const message = "failed for Bearer sk-live-abcdef and Ocp-Apim-Subscription-Key: sub-key-123";
    const redacted = redactMessage(message);
    expect(redacted.includes("sk-live-abcdef")).toBe(false);
    expect(redacted.includes("sub-key-123")).toBe(false);
    expect(redactSecrets("token super-secret-value here", ["super-secret-value"])).toBe(
      "token [redacted] here"
    );
  });

  test("MCP error results never echo the auth token", async () => {
    const failing: FetchLike = async () => {
      throw new Error("network down for Bearer sk-live-zzzzzz");
    };
    const server = createMcpServer(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("list_management_image_lists_get_all", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes("sk-live-zzzzzz")).toBe(false);
    expect(text).toContain("Bearer [redacted]");
  });

  test("still exposes 100% endpoint parity after hardening", () => {
    expect(SDK_ENDPOINTS).toHaveLength(48);
    expect(MCP_TOOLS).toHaveLength(48);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(48);
    expect(new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(48);
  });
});
