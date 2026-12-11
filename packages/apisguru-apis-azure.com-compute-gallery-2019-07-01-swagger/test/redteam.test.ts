import { describe, expect, test } from "bun:test";
import {
  GuardError,
  MAX_BODY_DEPTH,
  boundedRedacted,
  redactSecrets,
  safeHeaderValue,
  safeJsonBody,
  safePathParam,
  safeQueryEntry,
} from "../src/guards";
import { OrchidClient, type FetchLike, type Gallery } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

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

const GALLERY_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", galleryName: "g" } as const;

const GALLERY_BODY: Gallery = { location: "West US", name: "g" };

describe("red-team: SSRF & origin override", () => {
  test("rejects an absolute URL smuggled into a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY_BODY));
    const client = new OrchidClient({ fetch });
    await expect(client.galleriesGet({ ...GALLERY_PARAMS, galleryName: "http://evil.test/x" })).rejects.toThrow(
      GuardError
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects a protocol-relative path parameter and a userinfo-trick origin", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY_BODY));
    const client = new OrchidClient({ fetch });
    await expect(client.galleriesGet({ ...GALLERY_PARAMS, galleryName: "//evil.test" })).rejects.toThrow(
      GuardError
    );
    const confused = new OrchidClient({ fetch, baseUrl: "https://management.azure.com@evil.test" });
    expect(() => confused.buildUrl("/subscriptions/s/providers/Microsoft.Compute/galleries")).toThrow(
      /origin mismatch|must not embed credentials/
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects non-http base URLs and credential-bearing base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "must not embed credentials"
    );
  });
});

describe("red-team: path traversal", () => {
  test("rejects raw, single-encoded and double-encoded traversal segments", () => {
    for (const payload of ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fsecrets", "%252e%252e%252f", "a/../b"]) {
      expect(() => safePathParam(payload, "galleryName")).toThrow(GuardError);
    }
  });

  test("rejects encoded slashes, backslashes and control characters", () => {
    for (const payload of ["a%2fb", "a\\b", "a\u0000b", "a\u001fb", "a?b", "a#b", "a%b"]) {
      expect(() => safePathParam(payload, "galleryName")).toThrow(GuardError);
    }
  });

  test("accepts legitimate Azure names and percent-encodes a raw slash", () => {
    expect(safePathParam("myGallery_1.0", "galleryName")).toBe("myGallery_1.0");
    expect(safePathParam("1.0.0", "version")).toBe("1.0.0");
    expect(safePathParam("rg/x", "resourceGroupName")).toBe("rg%2Fx");
  });

  test("blocks traversal before any network call is made", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY_BODY));
    const client = new OrchidClient({ fetch });
    await expect(
      client.galleryImagesGet({ ...GALLERY_PARAMS, galleryImageName: "../../subscriptions/other" })
    ).rejects.toThrow("Path traversal");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in request bodies", () => {
    expect(() => safeJsonBody(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow("Forbidden object key");
    expect(() => safeJsonBody(JSON.parse('{"constructor":{"prototype":{"polluted":true}}}'))).toThrow(
      "Forbidden object key"
    );
    expect(() => safeJsonBody({ nested: [{ prototype: 1 }] })).toThrow("Forbidden object key");
  });

  test("does not pollute Object.prototype through a rejected body", async () => {
    const { fetch, calls } = mockFetch(() => json(GALLERY_BODY));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"location":"West US","__proto__":{"polluted":"yes"}}') as Gallery;
    await expect(client.galleriesCreateOrUpdate(GALLERY_PARAMS, hostile)).rejects.toThrow("Forbidden object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("MCP strict schemas reject unknown and polluting keys", () => {
    const tool = createMcpTools(new OrchidClient()).find((entry) => entry.name === "galleries_create_or_update");
    if (!tool) {
      throw new Error("galleries_create_or_update tool missing");
    }
    const polluted = tool.inputSchema.safeParse({
      ...GALLERY_PARAMS,
      body: JSON.parse('{"location":"West US","__proto__":{"polluted":true}}'),
    });
    const extra = tool.inputSchema.safeParse({ ...GALLERY_PARAMS, body: { location: "West US" }, admin: true });
    expect(polluted.success).toBe(false);
    expect(extra.success).toBe(false);
  });
});

describe("red-team: CRLF & header injection", () => {
  test("rejects CRLF, NUL and oversized header values", () => {
    expect(() => safeHeaderValue("a\r\nX-Injected: 1", "Authorization")).toThrow("CRLF");
    expect(() => safeHeaderValue("a\u0000b", "Authorization")).toThrow("CRLF");
    expect(() => safeHeaderValue("a".repeat(5000), "Authorization")).toThrow("too long");
    expect(safeHeaderValue("Bearer ok", "Authorization")).toBe("Bearer ok");
  });

  test("rejects a CRLF bearer token before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Evil: 1" });
    await expect(client.galleriesList({ subscriptionId: "sub" })).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });

  test("rejects header names outside the RFC 7230 token grammar", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Bad Header": "v" } });
    await expect(client.galleriesList({ subscriptionId: "sub" })).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in query values and illegal query keys", () => {
    expect(() => safeQueryEntry("api-version", "2019-07-01\r\nX: 1")).toThrow("CRLF");
    expect(() => safeQueryEntry("api version", "x")).toThrow("Invalid query parameter name");
  });
});

describe("red-team: ReDoS & payload DoS", () => {
  test("rejects deeply nested bodies without stack overflow", () => {
    let nested: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < MAX_BODY_DEPTH + 8; i += 1) {
      nested = { child: nested };
    }
    expect(() => safeJsonBody(nested)).toThrow(/levels of nesting/);
  });

  test("rejects oversized bodies and wide objects", () => {
    expect(() => safeJsonBody({ location: "x".repeat(300 * 1024) })).toThrow("exceeds");
    const wide: Record<string, string> = {};
    for (let i = 0; i < 600; i += 1) {
      wide[`k${i}`] = "v";
    }
    expect(() => safeJsonBody(wide)).toThrow("exceeds 512 keys");
  });

  test("rejects cyclic bodies instead of hanging", () => {
    const cyclic: Record<string, unknown> = { location: "West US" };
    cyclic.self = cyclic;
    expect(() => safeJsonBody(cyclic)).toThrow("cycle");
  });

  test("validates a 200 KB hostile name in linear time", () => {
    const hostile = `${"a.".repeat(100_000)}!`;
    const started = Date.now();
    expect(() => safePathParam(hostile, "galleryName")).toThrow(GuardError);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("Zod MCP schemas bound array sizes and string lengths", () => {
    const tool = createMcpTools(new OrchidClient()).find(
      (entry) => entry.name === "gallery_image_versions_create_or_update"
    );
    if (!tool) {
      throw new Error("gallery_image_versions_create_or_update tool missing");
    }
    const regions = Array.from({ length: 200 }, (_value, index) => ({ name: `r${index}` }));
    const oversized = tool.inputSchema.safeParse({
      ...GALLERY_PARAMS,
      galleryImageName: "img",
      galleryImageVersionName: "1.0.0",
      body: { location: "West US", properties: { publishingProfile: { targetRegions: regions } } },
    });
    const longString = tool.inputSchema.safeParse({
      ...GALLERY_PARAMS,
      galleryImageName: "img",
      galleryImageVersionName: "1.0.0",
      body: { location: "x".repeat(10_000) },
    });
    expect(oversized.success).toBe(false);
    expect(longString.success).toBe(false);
  });
});

describe("red-team: token leakage & refresh race", () => {
  test("redacts bearer tokens, signatures and api keys from messages", () => {
    const leaked = redactSecrets(
      "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig sig=abc123&access_token=secret-value sk-live_ABCDEFGH"
    );
    expect(leaked).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(leaked).not.toContain("secret-value");
    expect(leaked).not.toContain("sk-live_ABCDEFGH");
    expect(leaked).toContain("[REDACTED]");
    expect(boundedRedacted("x".repeat(2000)).endsWith("[truncated]")).toBe(true);
  });

  test("does not leak the access token through network error messages", async () => {
    const token = "super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket hang up while sending Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.galleriesList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error)).not.toContain(token);
    expect(String(error)).toContain("[REDACTED]");
  });

  test("serializes concurrent token refreshes into a single mint", async () => {
    let mints = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        mints += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${mints}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 12 }, () => client.galleriesList({ subscriptionId: "sub" }))
    );
    expect(results).toHaveLength(12);
    expect(mints).toBe(1);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "fresh-token";
      },
    });
    await expect(client.galleriesList({ subscriptionId: "sub" })).rejects.toThrow("refresh failed");
    await expect(client.galleriesList({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("MCP error results are bounded and redacted", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { message: "denied for Bearer leaked-token-value", code: "Unauthorized" } }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("galleries_get", GALLERY_PARAMS);
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.startsWith("401:")).toBe(true);
    expect(text).not.toContain("leaked-token-value");
    expect(text.length).toBeLessThan(1_024);
  });
});
