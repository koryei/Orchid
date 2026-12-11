/**
 * Hostile red-team exploit regression suite.
 *
 * Each test injects one attack and proves it is refused or neutralised:
 * SSRF origin override, path traversal, prototype pollution, CRLF header
 * injection, ReDoS/deep-nesting payloads in the MCP schemas and auth token
 * leakage or concurrent refresh races.
 */
import { describe, expect, test } from "bun:test";
import {
  TwinMakerClient,
  UnsafeRequestError,
  appendQuery,
  createClient,
  resolveSameOrigin,
  segment,
  type JsonObject,
  type TokenProvider,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";
import { assertSafeHeader, assertSafeInput, assertSafePath, assertSafeToken, redactToken } from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: () => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Builds nested JSON of `depth` levels without a recursive literal. */
function nested(depth: number): JsonObject {
  let node: JsonObject = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

const BASE = "https://iottwinmaker.us-east-1.amazonaws.com";
const SECRET = "secret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, absolute and backslash paths never leave the origin", () => {
    const client = createClient();
    for (const hostile of [
      "//evil.example.com/steal",
      "///evil.example.com",
      "\\\\evil.example.com/x",
      "/\\evil.example.com/x",
      "/workspaces/../../evil",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(UnsafeRequestError);
    }
    expect(client.buildUrl("/pricingplan")).toBe(`${BASE}/pricingplan`);
    expect(resolveSameOrigin(BASE, "/tags")).toBe(`${BASE}/tags`);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments are refused while encoded slashes stay inside one segment", () => {
    expect(segment("../pricingplan")).toBe("..%2Fpricingplan");
    expect(() => segment("..")).toThrow(UnsafeRequestError);
    expect(() => segment("%2e%2e")).toThrow(UnsafeRequestError);
    expect(segment("a/b")).toBe("a%2Fb");
    expect(() => assertSafePath("/workspaces/ws-1/%2e%2e/pricingplan")).toThrow(
      UnsafeRequestError
    );
    expect(() => assertSafePath("/workspaces/ws-1/entities/..%2F..%2Fpricingplan")).not.toThrow();
  });

  test("a traversal path parameter is refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TwinMakerClient({ fetch });

    await expect(client.getScene("ws-1", "..")).rejects.toThrow(UnsafeRequestError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in an MCP payload are refused and never reach Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new TwinMakerClient({ fetch });
    const hostile = JSON.parse('{"workspaceId":"ws-1","__proto__":{"polluted":"yes"}}') as JsonObject;

    await expect(callTool("GetWorkspace", hostile, client)).rejects.toThrow(/unsafe key/);
    expect(({} as JsonObject).polluted).toBeUndefined();
    expect(findTool("GetWorkspace")?.inputSchema.safeParse(hostile).success).toBe(false);
    expect(calls).toHaveLength(0);
  });

  test("constructor.prototype payloads are refused by the schema and the guard", () => {
    const hostile = JSON.parse('{"constructor":{"prototype":{"polluted":1}}}') as JsonObject;
    expect(() => assertSafeInput(hostile)).toThrow(UnsafeRequestError);
    expect(findTool("ListWorkspaces")?.inputSchema.safeParse(hostile).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a path parameter is encoded and cannot add a header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TwinMakerClient({ fetch });

    await client.getScene("ws-1", "s\r\nX-Evil: 1");

    expect(calls[0]?.url).toBe(`${BASE}/workspaces/ws-1/scenes/s%0D%0AX-Evil%3A%201`);
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });

  test("CRLF in configured headers, in the token and in a header value is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    expect(() => new TwinMakerClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } })).toThrow(
      UnsafeRequestError
    );
    expect(() => new TwinMakerClient({ fetch, headers: { "Bad Name": "v" } })).toThrow(
      UnsafeRequestError
    );
    expect(() => assertSafeToken("tok\r\nX-Evil: 1")).toThrow(UnsafeRequestError);
    expect(() => assertSafeHeader("X-Trace", "a\nX-Evil: 1")).toThrow(UnsafeRequestError);

    const auth: TokenProvider = {
      getToken: () => "tok\r\nX-Evil: 1",
      refreshToken: () => Promise.resolve("fresh"),
    };
    const client = new TwinMakerClient({ fetch, auth });
    await expect(client.getWorkspace("ws-1")).rejects.toThrow();
    expect(calls.every((call) => call.headers.get("X-Evil") === null)).toBe(true);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested MCP input is refused quickly by the schema and the guard", () => {
    const started = Date.now();
    const hostile = nested(5000);
    expect(() => assertSafeInput(hostile)).toThrow(/nesting is too deep/);
    expect(findTool("GetEntity")?.inputSchema.safeParse(hostile).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("oversized strings and huge arrays are refused", () => {
    const big = "a".repeat(200_000);
    expect(() => assertSafeInput({ workspaceId: big })).toThrow(/string is too long/);
    expect(findTool("GetWorkspace")?.inputSchema.safeParse({ workspaceId: big }).success).toBe(
      false
    );
    expect(() => assertSafeInput(Array.from({ length: 10_000 }, (_, i) => i))).toThrow(
      /too many values/
    );
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("a failing transport never echoes the bearer token in its error message", async () => {
    const auth: TokenProvider = {
      getToken: () => SECRET,
      refreshToken: () => Promise.resolve(SECRET),
    };
    const failing = (async () => {
      throw new Error(`socket closed while sending Bearer ${SECRET}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new TwinMakerClient({ fetch: failing, auth, maxRetries: 0 });

    let message = "";
    try {
      await client.getWorkspace("ws-1");
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).not.toContain(SECRET);
    expect(message).toContain("[redacted]");
    expect(redactToken(`Bearer ${SECRET}\r\nX-Evil: 1`, SECRET)).toBe("Bearer [redacted] X-Evil: 1");
  });

  test("a concurrent 401 storm performs exactly one refresh (no token race)", async () => {
    let token = "stale";
    let refreshes = 0;
    const auth: TokenProvider = {
      getToken: () => token,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        token = `tok-${refreshes}`;
        return token;
      },
    };
    const { fetch } = mockFetch(() =>
      token === "stale" ? json({ __type: "UnauthorizedException" }, 401) : json({ ok: true })
    );
    const client = new TwinMakerClient({ fetch, auth });

    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.getWorkspace("ws-1"))
    );

    expect(refreshes).toBe(1);
    expect(results.every((r) => r.ok === true)).toBe(true);
  });

  test("query values cannot smuggle a new header line into the URL", () => {
    const url = appendQuery("/tags", { resourceARN: "arn:x\r\nX-Evil: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(url).toBe("/tags?resourceARN=arn%3Ax%0D%0AX-Evil%3A+1");
  });
});
