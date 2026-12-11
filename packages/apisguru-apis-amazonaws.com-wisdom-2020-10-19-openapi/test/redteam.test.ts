import { describe, expect, test } from "bun:test";
import { ApiError, WisdomClient, type FetchLike } from "../src/client";
import {
  hasProtoPollution,
  nullProtoCopy,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  safeJsonPayload,
  safeOrigin,
  safePathParam,
} from "../src/harden";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const assistantId = "8f4b2c1d-1234-4abc-9def-0123456789ab";
const resourceArn = `arn:aws:wisdom:us-east-1:123456789012:assistant/${assistantId}`;
const secretToken = "super-secret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("refuses a path parameter that tries to swap the origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch });
    await expect(
      client.listTagsForResource({ resourceArn: "https://evil.example/steal" })
    ).rejects.toThrow("Origin override refused");
    await expect(
      client.listTagsForResource({ resourceArn: "//evil.example/steal" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("refuses a base URL with embedded credentials or a bad scheme", () => {
    expect(() => safeOrigin("https://user:pass@evil.example")).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => safeOrigin("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => safeOrigin("https://wisdom.us-east-1.amazonaws.com")).not.toThrow();
  });

  test("keeps every request on the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch, baseUrl: "https://wisdom.us-east-1.amazonaws.com" });
    await client.listTagsForResource({ resourceArn });
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://wisdom.us-east-1.amazonaws.com");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-dot, backslash and encoded traversal payloads", () => {
    expect(() => safePathParam("../../etc/passwd", "id")).toThrow("Unsafe path parameter");
    expect(() => safePathParam("..\\..\\windows", "id")).toThrow("Unsafe path parameter");
    expect(() => safePathParam("%2e%2e%2fadmin", "id")).toThrow("Encoded path traversal refused");
    expect(() => safePathParam("a%5cb", "id")).toThrow("Encoded path traversal refused");
    expect(() => safePathParam("/absolute", "id")).toThrow("Unsafe path parameter");
  });

  test("encodes a legitimate identifier without changing the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch });
    await client.listTagsForResource({ resourceArn });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(resourceArn)}`);
    expect(url.pathname.includes("..")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype in JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WisdomClient({ fetch });
    const polluted = JSON.parse('{"tags":{"__proto__":{"isAdmin":true}}}') as {
      tags: Record<string, string>;
    };
    await expect(client.tagResource({ resourceArn, tags: polluted.tags })).rejects.toThrow(
      "Prototype pollution key refused"
    );
    const nested = JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}') as Record<
      string,
      unknown
    >;
    expect(() => safeJsonPayload(nested)).toThrow("Prototype pollution key refused");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("detects pollution and copies into a null-prototype record", () => {
    expect(hasProtoPollution(JSON.parse('{"a":{"__proto__":{"x":1}}}'))).toBe(true);
    expect(hasProtoPollution(JSON.parse('{"a":{"b":1}}'))).toBe(false);
    const copy = nullProtoCopy(
      JSON.parse('{"safe":"yes","__proto__":"hijack"}') as Record<string, string>
    );
    expect(Object.getPrototypeOf(copy)).toBeNull();
    expect(copy.safe).toBe("yes");
    expect(Object.keys(copy)).toEqual(["safe"]);
  });

  test("drops prototype-polluting query keys", () => {
    const client = new WisdomClient();
    const url = client.buildUrl(
      "/assistants",
      {},
      JSON.parse('{"maxResults":5,"__proto__":"x"}') as Record<string, number>
    );
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("__proto__")).toBeNull();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in custom headers and rejects malformed header names", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.listTagsForResource({ resourceArn })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
    expect(() => safeHeaderValue("ok\u0000bad")).toThrow("Invalid CRLF sequence");
    expect(() => safeHeaderName("X-Evil\r\nInjected")).toThrow("Invalid header name");
  });

  test("refuses CRLF smuggled through the auth hook", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({
      fetch,
      getAuthHeader: () => `Bearer abc\r\nX-Evil: ${secretToken}`,
    });
    const error = await client.listTagsForResource({ resourceArn }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error instanceof Error ? error.message : error)).not.toContain(secretToken);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("refuses pathological repetition and oversized path parameters", () => {
    expect(() => safePathParam(`${"a".repeat(5000)}`, "id")).toThrow("exceeds");
    expect(() => safePathParam(`${"a".repeat(200)}b`, "id")).toThrow("repeated sequence");
  });

  test("refuses deeply nested and oversized JSON payloads", () => {
    let deep = "1";
    for (let i = 0; i < 40; i += 1) {
      deep = `{"a":${deep}}`;
    }
    expect(() => safeJsonPayload(JSON.parse(deep))).toThrow("nested too deeply");
    const wide = { items: Array.from({ length: 30_000 }, () => 1) };
    expect(() => safeJsonPayload(wide)).toThrow("Payload too large");
    expect(() => safeJsonPayload({ text: "a".repeat(70_000) })).toThrow("string too long");
  });

  test("MCP schemas reject hostile input without touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new WisdomClient({ fetch }));
    const traversal = await server.callTool("get_assistant", { assistantId: "../../etc/passwd" });
    expect(traversal.isError).toBe(true);
    const crlf = await server.callTool("list_tags_for_resource", {
      resourceArn: `arn:aws:wisdom:us-east-1:123456789012:assistant/${assistantId}\r\nX-Evil: 1`,
    });
    expect(crlf.isError).toBe(true);
    const pollutedSchema = await server.callTool(
      "query_assistant",
      JSON.parse(`{"assistantId":"${assistantId}","queryText":"x","__proto__":{"admin":true}}`)
    );
    expect(pollutedSchema.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("MCP handlers neutralise a polluted tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new WisdomClient({ fetch }));
    const result = await server.callTool(
      "tag_resource",
      JSON.parse(`{"resourceArn":"${resourceArn}","tags":{"__proto__":{"isAdmin":true}}}`)
    );
    expect(result.isError).toBeDefined();
    for (const call of calls) {
      const body = JSON.parse(call.body ?? "{}") as { tags?: Record<string, unknown> };
      expect(Object.prototype.hasOwnProperty.call(body.tags ?? {}, "__proto__")).toBe(false);
    }
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens from refresh failures", async () => {
    const { fetch } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({
      fetch,
      getAuthHeader: () => {
        throw new Error(`refresh rejected for Bearer ${secretToken}`);
      },
    });
    const error = await client.listTagsForResource({ resourceArn }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).toContain("[redacted]");
    expect(message).not.toContain(secretToken);
    expect(redactSecrets(`Bearer ${secretToken}`)).toBe("Bearer [redacted]");
    expect(redactSecrets(`Credential=${secretToken}, SignedHeaders=host`)).not.toContain(
      secretToken
    );
  });

  test("concurrent 401s share exactly one refresh and never leak the token", async () => {
    let refreshes = 0;
    let unauthorised = 4;
    const { fetch, calls } = mockFetch(() => {
      if (unauthorised > 0) {
        unauthorised -= 1;
        return json({ __type: "UnauthorizedException" }, 401);
      }
      return json({ tags: {} });
    });
    const client = new WisdomClient({
      fetch,
      maxRetries: 2,
      getAuthHeader: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `Bearer token-${refreshes}-${secretToken}`;
      },
    });
    await Promise.all([
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
    ]);
    expect(refreshes).toBe(2);
    for (const call of calls) {
      expect(call.headers.get("X-Evil")).toBeNull();
      expect(call.headers.get("Authorization")?.includes("\r")).toBe(false);
    }
    const failure = await client
      .listTagsForResource({ resourceArn: "https://evil.example" })
      .catch((err: unknown) => err);
    expect(failure instanceof Error).toBe(true);
    expect(String(failure instanceof Error ? failure.message : failure)).not.toContain(secretToken);
  });
});
