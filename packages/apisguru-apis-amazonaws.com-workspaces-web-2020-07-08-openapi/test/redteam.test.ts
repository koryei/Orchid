import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkSpacesWebClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const portalArn = "arn:aws:workspaces-web:us-east-1:123456789012:portal/11111111-2222-3333-4444-555555555555";
const trustStoreArn = "arn:aws:workspaces-web:us-east-1:123456789012:trustStore/99999999-8888-7777-6666-555555555555";

describe("red team: SSRF and origin override", () => {
  test("absolute and protocol-relative path templates cannot retarget the origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [] }));
    const client = new WorkSpacesWebClient({ fetch, baseUrl: "https://workspaces-web.us-east-1.amazonaws.com" });
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("Unsafe path template");
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Unsafe path template");
    const hostile = client.buildUrl("/portals/{portalArn}", { portalArn: "https://evil.example" });
    expect(hostile.origin).toBe("https://workspaces-web.us-east-1.amazonaws.com");
    expect(hostile.pathname.split("/").filter(Boolean)).toHaveLength(2);
    await client.listTagsForResource({ resourceArn: portalArn });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://workspaces-web.us-east-1.amazonaws.com");
  });

  test("base URLs with embedded credentials or unsupported schemes are rejected", () => {
    expect(() => new WorkSpacesWebClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new WorkSpacesWebClient({ baseUrl: "https://user:pass@example.test" }).buildUrl("/")).toThrow(
      "Credentials in base URL are not allowed"
    );
  });
});

describe("red team: path traversal", () => {
  test("raw, encoded and double-encoded traversal sequences are rejected", () => {
    const client = new WorkSpacesWebClient({ baseUrl: "https://example.test" });
    for (const hostile of ["../../admin", "..%2fadmin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "a\\b", ".hidden"]) {
      expect(() => client.buildUrl("/portals/{portalArn}", { portalArn: hostile })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("encoded slashes never escape the single path segment", () => {
    const client = new WorkSpacesWebClient({ baseUrl: "https://example.test" });
    const url = client.buildUrl("/portals/{portalArn}", { portalArn: "a%2Fb" });
    expect(url.pathname.split("/").filter(Boolean)).toHaveLength(2);
    expect(url.pathname.endsWith("/a%252Fb")).toBe(true);
  });
});

describe("red team: prototype pollution", () => {
  test("dangerous keys are stripped from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ portalArn }));
    const client = new WorkSpacesWebClient({ fetch });
    const polluted = JSON.parse('{"displayName":"x","__proto__":{"admin":true},"nested":{"constructor":{"x":1}}}');
    await client.createPortal(polluted);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.keys(sent).sort()).toEqual(["displayName", "nested"]);
    expect(sent.nested).toEqual({});
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("dangerous query parameter names are rejected", () => {
    const client = new WorkSpacesWebClient({ baseUrl: "https://example.test" });
    const protoQuery = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/portals", {}, protoQuery)).toThrow("Unsafe query parameter name");
    expect(() => client.buildUrl("/portals", {}, { ["constructor"]: "x" })).toThrow(
      "Unsafe query parameter name"
    );
  });

  test("MCP schemas reject prototype pollution keys in string maps", async () => {
    const { fetch } = mockFetch(() => json({ portalArn }));
    const tools = createMcpTools(new WorkSpacesWebClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_identity_provider");
    if (!tool) {
      throw new Error("create_identity_provider tool missing");
    }
    const result = await tool.handler({
      identityProviderName: "idp",
      identityProviderType: "SAML",
      portalArn,
      identityProviderDetails: JSON.parse('{"constructor":"polluted"}'),
    });
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF, bare CR and NUL bytes in header values are rejected", async () => {
    const { fetch } = mockFetch(() => json({ tags: [] }));
    for (const hostile of ["a\r\nX-Injected: 1", "a\rX-Injected: 1", "a\nX-Injected: 1", "a\u0000b"]) {
      const client = new WorkSpacesWebClient({ fetch, headers: { "X-Test": hostile } });
      await expect(client.listTagsForResource({ resourceArn: portalArn })).rejects.toThrow(
        "header value"
      );
    }
  });

  test("CRLF in the dynamic auth header is rejected before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [] }));
    const client = new WorkSpacesWebClient({
      fetch,
      maxRetries: 0,
      getAuthHeader: () => "AWS4-HMAC-SHA256\r\nX-Injected: 1",
    });
    await expect(client.listTagsForResource({ resourceArn: portalArn })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("header names with separators are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [] }));
    const client = new WorkSpacesWebClient({ fetch, headers: { "X Bad: Name": "v" }, maxRetries: 0 });
    await expect(client.listTagsForResource({ resourceArn: portalArn })).rejects.toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and resource exhaustion", () => {
  test("oversized MCP payloads are rejected before schema parsing", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new WorkSpacesWebClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_portal");
    if (!tool) {
      throw new Error("create_portal tool missing");
    }
    const result = await tool.handler({ displayName: "a".repeat(300_000) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("payload too large");
  });

  test("deeply nested MCP input is rejected quickly", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new WorkSpacesWebClient({ fetch }));
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 500; i += 1) {
      deep = { next: deep };
    }
    const started = Date.now();
    const result = await server.callTool("create_portal", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting depth exceeded");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("long hostile strings in ARN fields fail validation without backtracking", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new WorkSpacesWebClient({ fetch }));
    const hostile = `${"a".repeat(4_000)}${".".repeat(4_000)}`;
    const started = Date.now();
    const result = await server.callTool("get_portal", { portalArn: hostile });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("red team: auth leakage and refresh races", () => {
  test("error messages never echo credentials or session tokens", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "Authorization: Bearer supersecrettoken" }, 403)
    );
    const client = new WorkSpacesWebClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Amz-Security-Token": "AKIAABCDEFGHIJKLMNOP" },
      getAuthHeader: () => "AWS4-HMAC-SHA256 Credential=AKIAABCDEFGHIJKLMNOP/20240101",
    });
    const error = await client.listPortals().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.code).toBe("AccessDeniedException");
      expect(error.message).not.toContain("supersecrettoken");
      expect(error.message).not.toContain("AKIAABCDEFGHIJKLMNOP");
      expect(error.message).not.toContain("Bearer");
    }
  });

  test("concurrent requests share a single in-flight token refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ tags: [] }));
    const client = new WorkSpacesWebClient({
      fetch,
      getAuthHeader: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listTagsForResource({ resourceArn: portalArn }),
      client.listTagsForResource({ resourceArn: portalArn }),
      client.listTagsForResource({ resourceArn: portalArn }),
    ]);
    expect(refreshes).toBe(1);
  });

  test("a rejected refresh does not poison later requests", async () => {
    let attempt = 0;
    const { fetch } = mockFetch(() => json({ tags: [] }));
    const client = new WorkSpacesWebClient({
      fetch,
      maxRetries: 0,
      getAuthHeader: () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("refresh failed");
        }
        return "fresh-token";
      },
    });
    await expect(client.listTagsForResource({ resourceArn: portalArn })).rejects.toThrow("refresh failed");
    await expect(client.listTagsForResource({ resourceArn: portalArn })).resolves.toEqual({ tags: [] });
    expect(attempt).toBe(2);
  });
});

describe("red team: parity is preserved after hardening", () => {
  test("SDK and MCP manifests still cover every operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(58);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_trust_store_certificate");
    expect(tool?.path).toBe("/trustStores/{trustStoreArn}/certificate#thumbprint");
    expect(tool?.inputSchema.safeParse({ trustStoreArn, thumbprint: "a".repeat(64) }).success).toBe(true);
  });
});
