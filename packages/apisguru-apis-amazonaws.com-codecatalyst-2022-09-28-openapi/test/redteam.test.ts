import { describe, expect, test } from "bun:test";
import {
  CodeCatalystApiError,
  CodeCatalystClient,
  REDACTED,
  assertSafeHeaders,
  assertSafePathParam,
  assertSafePayload,
  createClient,
  redactSensitive,
  resolveSameOrigin,
  toQueryString,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function poisonedPayload(): JsonObject {
  return JSON.parse('{"displayName":"Proj","__proto__":{"polluted":true}}') as JsonObject;
}

function nestedPayload(depth: number): JsonObject {
  let node: JsonObject = { value: "leaf" };
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

const BASE = "https://codecatalyst.global.api.aws";
const SPACE = "my-space";
const PROJECT = "my-project";

describe("redteam: SSRF and origin override", () => {
  test("rejects protocol-relative, backslash and absolute origin overrides", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/v1/spaces")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/v1/spaces")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "//attacker.test/")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "https://attacker.test/")).not.toThrow();
  });

  test("hostile relative paths can never escape the configured origin", () => {
    const client = createClient({ baseUrl: `${BASE}/` });
    for (const path of [
      "/session",
      "/v1/spaces/../admin",
      "/v1/spaces/%2e%2e/admin",
      "/v1/spaces/a%2fb",
    ]) {
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.protocol).toBe("https:");
      expect(url.host).toBe("codecatalyst.global.api.aws");
    }
    expect(new URL(client.buildUrl("/v1/spaces/../admin")).pathname).toBe("/v1/admin");
    expect(new URL(client.buildUrl("/v1/spaces/a%2fb")).pathname).toBe("/v1/spaces/a%2fb");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects dot segments, encoded separators and separators in path params", () => {
    expect(() => assertSafePathParam("name", "..")).toThrow(/relative path segments/);
    expect(() => assertSafePathParam("name", "%2e%2e")).toThrow(/relative path segments/);
    expect(() => assertSafePathParam("name", "a%2fb")).toThrow(/relative path segments/);
    expect(() => assertSafePathParam("name", "../admin")).toThrow(/path separators/);
    expect(() => assertSafePathParam("name", "a/b")).toThrow(/path separators/);
    expect(() => assertSafePathParam("name", "a\\b")).toThrow(/path separators/);
    expect(() => assertSafePathParam("name", "ok-name_1.2")).not.toThrow();
  });

  test("client methods refuse traversal values before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeCatalystClient({ fetch });
    await expect(client.getSpace("../admin")).rejects.toThrow(/path separators/);
    await expect(client.getSourceRepository(SPACE, PROJECT, "repo/../secret")).rejects.toThrow(
      /path separators/
    );
    await expect(client.getSpace("%2e%2e")).rejects.toThrow(/relative path segments/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in nested payloads", () => {
    expect(() => assertSafePayload(poisonedPayload())).toThrow(/unsafe key/);
    expect(() =>
      assertSafePayload({ filters: [{ values: [{ constructor: { prototype: {} } }] }] })
    ).toThrow(/unsafe key/);
    expect(() => assertSafePayload(new Map())).toThrow(/plain objects/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects unsafe query keys and never mutates Object.prototype", async () => {
    const query = Object.fromEntries([["__proto__", "polluted"]]) as Record<string, string>;
    expect(() => toQueryString(query)).toThrow(/unsafe query key/);
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeCatalystClient({ fetch });
    await expect(
      client.createProject(SPACE, poisonedPayload() as unknown as { displayName: string })
    ).rejects.toThrow(/unsafe key/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects control characters and malformed header names", () => {
    expect(() => assertSafeHeaders({ "X-Trace": "ok\r\nX-Injected: 1" })).toThrow(
      /control characters/
    );
    expect(() => assertSafeHeaders({ "Bad Header": "value" })).toThrow(/invalid header name/);
    expect(() => createClient({ headers: { "X-Trace": "a\nb" } })).toThrow(/control characters/);
  });

  test("rejects CRLF in per-call headers and in provider-supplied tokens", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeCatalystClient({ fetch, maxRetries: 0 });
    await expect(
      client.verifySession({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);

    const tokenClient = new CodeCatalystClient({
      fetch,
      maxRetries: 0,
      tokenProvider: () => "tok\r\nX-Injected: 1",
    });
    await expect(tokenClient.verifySession()).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("bounded schemas reject oversized and pathological strings quickly", () => {
    const spaceTool = findTool("GetSpace");
    const started = Date.now();
    expect(spaceTool?.inputSchema.safeParse({ name: "a".repeat(50_000) }).success).toBe(false);
    expect(spaceTool?.inputSchema.safeParse({ name: `${"a-".repeat(5_000)}!` }).success).toBe(false);
    expect(spaceTool?.inputSchema.safeParse({ name: "valid-space" }).success).toBe(true);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("deeply nested input is rejected before schema parsing or recursion overflow", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeCatalystClient({ fetch });
    await expect(callTool("ListSpaces", nestedPayload(500), client)).rejects.toThrow(/nesting/);
    expect(calls).toHaveLength(0);
  });

  test("oversized pagination tokens and filter arrays are rejected", () => {
    const tool = findTool("ListDevEnvironments");
    expect(
      tool?.inputSchema.safeParse({
        spaceName: SPACE,
        projectName: PROJECT,
        nextToken: "t".repeat(4096),
      }).success
    ).toBe(false);
    const filters = Array.from({ length: 50 }, () => ({ key: "name", values: ["a"] }));
    expect(
      tool?.inputSchema.safeParse({ spaceName: SPACE, projectName: PROJECT, filters }).success
    ).toBe(false);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("error bodies are redacted so credentials never surface", () => {
    const redacted = redactSensitive({
      message: "denied",
      secret: "abc123",
      nested: { authorization: "Bearer abc123", requestId: "req-1" },
    }) as JsonObject;
    expect(redacted.secret).toBe(REDACTED);
    expect((redacted.nested as JsonObject).authorization).toBe(REDACTED);
    expect((redacted.nested as JsonObject).requestId).toBe("req-1");
    expect(redacted.message).toBe("denied");
  });

  test("thrown API errors never contain the access token", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", secret, token: secret }, 403)
    );
    const client = new CodeCatalystClient({ fetch, tokenProvider: () => secret });
    let caught: unknown;
    try {
      await client.deleteSpace(SPACE);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CodeCatalystApiError);
    const apiError = caught as CodeCatalystApiError;
    expect(apiError.message).not.toContain(secret);
    expect(JSON.stringify(apiError.body)).not.toContain(secret);
    expect((apiError.body as JsonObject).secret).toBe(REDACTED);
  });

  test("concurrent requests coalesce into a single OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ identity: "user-1" }));
    const client = new CodeCatalystClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });

    await Promise.all([
      client.verifySession(),
      client.verifySession(),
      client.verifySession(),
      client.verifySession(),
      client.verifySession(),
    ]);

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("MCP tool handlers validate before touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeCatalystClient({ fetch });
    await expect(callTool("GetSpace", { name: "../admin" }, client)).rejects.toThrow();
    await expect(callTool("GetSpace", nestedPayload(200), client)).rejects.toThrow(/nesting/);
    expect(calls).toHaveLength(0);
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
  });
});
