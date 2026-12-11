import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ServiceFabricMeshClient,
  type FetchLike,
  type MeshResource,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  TokenSource,
  assertSafeBaseUrl,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeSegment,
} from "../src/security";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "sbz_demo";
const APPLICATION = "helloWorldApp";
const SECRET = "super-secret-oauth-token-value";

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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function payload(value: unknown): MeshResource {
  return value as MeshResource;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects non-http base URLs and credential-bearing origins", () => {
    expect(() => new ServiceFabricMeshClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new ServiceFabricMeshClient({ baseUrl: "http://user:pass@management.azure.com" })).toThrow(
      "must not contain credentials"
    );
    expect(() => assertSafeBaseUrl("https://management.azure.com/?next=http://169.254.169.254")).toThrow(
      "must not contain a query"
    );
  });

  test("blocks protocol-relative path override of the pinned origin", () => {
    const client = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("//169.254.169.254/latest/meta-data")).toThrow(
      "Protocol-relative request path rejected"
    );
    expect(() => client.buildUrl("/providers\nHost: evil.test")).toThrow("Control character");
    expect(client.buildUrl("/providers/Microsoft.ServiceFabricMesh/operations").origin).toBe(
      "https://management.azure.com"
    );
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded slashes, backslashes and percent payloads", () => {
    expect(() => sanitizeSegment("applicationName", "../secrets")).toThrow("Path traversal segment rejected");
    expect(() => sanitizeSegment("applicationName", "..%2f..%2fsecrets")).toThrow("Path traversal segment rejected");
    expect(() => sanitizeSegment("applicationName", "a%2e%2e%2fb")).toThrow("Path traversal segment rejected");
    expect(() => sanitizeSegment("applicationName", "a/b")).toThrow("Path traversal segment rejected");
    expect(() => sanitizeSegment("applicationName", "a\\b")).toThrow("Path traversal segment rejected");
    expect(() => sanitizeSegment("applicationName", "a%00b")).toThrow("Path traversal segment rejected");
    expect(sanitizeSegment("applicationName", "hello world")).toBe("hello%20world");
  });

  test("SDK refuses traversal through a real endpoint call", async () => {
    const client = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getApplication(SUBSCRIPTION, RESOURCE_GROUP, "../../subscriptions")).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in outgoing bodies", () => {
    const polluted = JSON.parse('{"location":"eastus","properties":{"__proto__":{"isAdmin":true}}}');
    expect(() => assertSafePayload(polluted)).toThrow("Prototype pollution key rejected");
    const nested = JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}');
    expect(() => assertSafePayload(nested)).toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });

  test("client refuses to serialize a polluted body and query map", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 201));
    const client = new ServiceFabricMeshClient({ fetch });
    const polluted = JSON.parse('{"location":"eastus","properties":{"__proto__":{"isAdmin":true}}}');
    await expect(
      client.createApplication(SUBSCRIPTION, RESOURCE_GROUP, APPLICATION, payload(polluted))
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    expect(() =>
      client.buildUrl("/providers/Microsoft.ServiceFabricMesh/operations", {
        ...(JSON.parse('{"__proto__":"x"}') as Record<string, string>),
      })
    ).toThrow("Prototype pollution key rejected");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in header values and auth tokens", () => {
    expect(() => sanitizeHeaderValue("Bearer abc\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("abc\u0000def")).toThrow("Invalid control character");
    expect(() => new ServiceFabricMeshClient({ headers: { "X-Trace": "a\r\nHost: evil.test" } })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => new ServiceFabricMeshClient({ headers: { "Bad Name": "x" } })).toThrow("Invalid header name");
    expect(() => new ServiceFabricMeshClient({ token: `${SECRET}\r\nX-Injected: 1` })).toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("query values cannot smuggle header separators", () => {
    const client = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.buildUrl("/providers/Microsoft.ServiceFabricMesh/operations", { tail: "1\r\nHost: x" })
    ).toThrow("Control character in query parameter");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deep nesting and oversized JSON payloads without recursion", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafePayload(deep)).toThrow("Payload nesting too deep");
    const wide = Array.from({ length: 6000 }, () => "x");
    expect(() => assertSafePayload(wide)).toThrow("Payload too large");
  });

  test("MCP schemas bound string length so pathological input is refused fast", () => {
    const server = createMcpServer(new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = server.tools.find((entry) => entry.name === "application_get");
    if (!tool) {
      throw new Error("application_get tool missing");
    }
    const started = Date.now();
    const huge = "a".repeat(1_000_000);
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: huge,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: APPLICATION,
    });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
    const traversal = tool.inputSchema.safeParse({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: "%2e%2e%2fsecret",
    });
    expect(traversal.success).toBe(false);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: `denied for ${SECRET}` }, 403));
    const client = new ServiceFabricMeshClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("HTTP 403");
    }
    expect(redactSecrets(`leak ${SECRET}`, SECRET)).toBe("leak [redacted]");
  });

  test("concurrent callers share exactly one OAuth refresh", async () => {
    let issued = 0;
    const source = new TokenSource(undefined, async () => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    });
    const tokens = await Promise.all([source.get(), source.get(), source.get(), source.get()]);
    expect(issued).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    source.invalidate();
    expect(await source.get()).toBe("token-2");
    expect(issued).toBe(2);
  });

  test("a 401 rotates the token once and the retry uses the fresh bearer", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json({ value: [] })
    );
    const client = new ServiceFabricMeshClient({
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      tokenProvider: async () => {
        refreshes += 1;
        return `rotated-${refreshes}`;
      },
    });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer rotated-2");
  });
});
