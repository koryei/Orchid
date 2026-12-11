import { describe, expect, test } from "bun:test";
import {
  CloudResourceManagerClient,
  SDK_ENDPOINTS,
  TokenRefresher,
  assertSafeJson,
  redactSecrets,
  sanitizePathParam,
  type FetchLike,
  type GoogleQuery,
} from "../src/client";
import { createMcpServer, createMcpTools, safeHeaders } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function fixedFetch(response: Response): FetchLike {
  return async () => response;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses non-http(s) base URLs and embedded credentials", () => {
    expect(() => new CloudResourceManagerClient({ baseUrl: "file:///etc/passwd" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new CloudResourceManagerClient({ baseUrl: "gopher://evil.test" })).toThrow(
      "Unsupported protocol"
    );
    expect(
      () => new CloudResourceManagerClient({ baseUrl: "https://user:pass@evil.test" })
    ).toThrow("Credentials in the base URL");
  });

  test("keeps every request on the configured origin", () => {
    const client = new CloudResourceManagerClient({ baseUrl: "https://cloudresourcemanager.googleapis.com" });
    expect(() => client.buildUrl("/v1/projects/{projectId}", { projectId: "//evil.test/x" })).toThrow(
      "Unsafe path parameter"
    );
    expect(client.buildUrl("/v1/projects").toString()).toBe(
      "https://cloudresourcemanager.googleapis.com/v1/projects"
    );
    const url = client.buildUrl("/v1/projects/{projectId}", { projectId: "p1" });
    expect(url.origin).toBe("https://cloudresourcemanager.googleapis.com");
    expect(url.host).toBe("cloudresourcemanager.googleapis.com");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects dot segments, encoded slashes and encoded dots", () => {
    for (const attack of ["../admin", "a/../b", "..", ".", "a//b", "a/%2e%2e/b", "%2f", "a\\b", "a%00b"]) {
      expect(() => sanitizePathParam(attack)).toThrow();
    }
  });

  test("the client refuses traversal before it reaches fetch", async () => {
    const { fetch, calls } = recorder();
    const client = new CloudResourceManagerClient({ fetch });
    await expect(client.projectsGet("../../v1/liens")).rejects.toThrow("Unsafe path parameter");
    await expect(client.organizationsGet("organizations/%2e%2e/liens")).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("a colon in a segment is encoded so it cannot forge a custom verb", () => {
    expect(sanitizePathParam("p1:undelete")).toBe("p1%3Aundelete");
    expect(sanitizePathParam("projects/123")).toBe("projects/123");
  });
});

describe("redteam: prototype pollution", () => {
  test("poisoned JSON bodies are refused before any request is sent", async () => {
    const { fetch, calls } = recorder();
    const client = new CloudResourceManagerClient({ fetch });
    const proto = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>;
    await expect(client.projectsCreate(proto)).rejects.toThrow("Unsafe JSON key");
    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<
      string,
      unknown
    >;
    await expect(client.organizationsSearch(ctor)).rejects.toThrow("Unsafe JSON key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("prototype-polluting query keys are rejected", () => {
    const client = new CloudResourceManagerClient({ fetch: recorder().fetch });
    const query = JSON.parse('{"__proto__":"x"}') as GoogleQuery;
    expect(() => client.buildUrl("/v1/projects", {}, query)).toThrow("Unsafe query parameter");
    const ctor = JSON.parse('{"constructor":"x"}') as GoogleQuery;
    expect(() => client.buildUrl("/v1/projects", {}, ctor)).toThrow("Unsafe query parameter");
  });

  test("MCP schemas are strict and reject unknown or polluted keys", () => {
    const tools = createMcpTools(new CloudResourceManagerClient({ fetch: recorder().fetch }));
    const create = tools.find((tool) => tool.name === "projects_create");
    if (!create) {
      throw new Error("projects_create tool missing");
    }
    const proto = JSON.parse('{"body":{"__proto__":{"polluted":true}}}');
    expect(create.inputSchema.safeParse(proto).success).toBe(false);
    expect(create.inputSchema.safeParse({ extra: 1 }).success).toBe(false);
    expect(create.inputSchema.safeParse({ body: { projectId: "p1" } }).success).toBe(true);
  });

  test("assertSafeJson accepts ordinary payloads and bounds nesting", () => {
    expect(() => assertSafeJson({ a: [1, "two", { b: true }] })).not.toThrow();
    let deep: Record<string, unknown> = { leaf: 1 };
    for (let index = 0; index < 40; index += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow("nested too deeply");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("auth tokens and custom headers cannot smuggle a second header", async () => {
    const { fetch, calls } = recorder();
    const badToken = new CloudResourceManagerClient({
      fetch,
      accessToken: "abc\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(badToken.projectsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);

    const badName = new CloudResourceManagerClient({
      fetch,
      headers: { "X-Bad\r\nInjected": "1" },
      maxRetries: 0,
    });
    await expect(badName.projectsList()).rejects.toThrow("Invalid header name");

    const nul = new CloudResourceManagerClient({
      fetch,
      headers: { "X-Bad": "a\u0000b" },
      maxRetries: 0,
    });
    await expect(nul.projectsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("safeHeaders blocks credential forwarding and injection", () => {
    expect(safeHeaders({ "X-Trace": "abc" })).toEqual({ "X-Trace": "abc" });
    expect(() => safeHeaders({ Authorization: "Bearer x" })).toThrow("Blocked header");
    expect(() => safeHeaders({ Cookie: "a=b" })).toThrow("Blocked header");
    expect(() => safeHeaders({ "X-Evil": "a\r\nHost: evil.test" })).toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("query values cannot inject CRLF into the URL", () => {
    const client = new CloudResourceManagerClient({ fetch: recorder().fetch });
    expect(() => client.buildUrl("/v1/projects", {}, { filter: "a\r\nX: 1" })).toThrow(
      "Unsafe query value"
    );
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized and deeply nested MCP inputs are rejected quickly", async () => {
    const server = createMcpServer(new CloudResourceManagerClient({ fetch: recorder().fetch }));
    const huge = await server.callTool("projects_create", {
      body: { name: "a".repeat(100_000) },
    });
    expect(huge.isError).toBe(true);

    let deep: Record<string, unknown> = { id: "x" };
    for (let index = 0; index < 200; index += 1) {
      deep = { child: deep };
    }
    const nested = await server.callTool("projects_create", { body: { parent: deep } });
    expect(nested.isError).toBe(true);
  });

  test("pathologically long identifiers fail the schema in linear time", () => {
    const tools = createMcpTools(new CloudResourceManagerClient({ fetch: recorder().fetch }));
    const get = tools.find((tool) => tool.name === "projects_get");
    if (!get) {
      throw new Error("projects_get tool missing");
    }
    const started = Date.now();
    expect(get.inputSchema.safeParse({ projectId: `${"a".repeat(50_000)}!`.repeat(4) }).success).toBe(
      false
    );
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("array floods are bounded", async () => {
    const server = createMcpServer(new CloudResourceManagerClient({ fetch: recorder().fetch }));
    const flood = {
      resource: "projects/1",
      body: { permissions: Array.from({ length: 5_000 }, (_value, index) => `p${index}`) },
    };
    const result = await server.callTool("projects_test_iam_permissions", flood);
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages and tool results never contain the token", async () => {
    const secret = "ya29.SUPER-SECRET-TOKEN";
    const failing: FetchLike = async () => {
      throw new Error(`connect failed for access_token=${secret}`);
    };
    const client = new CloudResourceManagerClient({ fetch: failing, accessToken: secret, maxRetries: 0 });
    const error = await client.projectsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[REDACTED]");
    }

    const server = createMcpServer(client, { secrets: [secret] });
    const result = await server.callTool("projects_get", { projectId: "p1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });

  test("redactSecrets scrubs bearer tokens and key/value pairs", () => {
    const out = redactSecrets("GET /v1/projects?access_token=abc123&key=AIzaSyLEAKED", ["abc123"]);
    expect(out).not.toContain("abc123");
    expect(out).not.toContain("AIzaSyLEAKED");
    expect(out).toContain("[REDACTED]");
  });

  test("concurrent 401s share a single refresh and converge on the new token", async () => {
    let refreshes = 0;
    const oldToken = "old-token-value";
    const newToken = "new-token-value";
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === `Bearer ${oldToken}`) {
        return new Response("{}", { status: 401 });
      }
      return new Response(JSON.stringify({ projectId: "p1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const client = new CloudResourceManagerClient({
      fetch: fetchImpl,
      accessToken: oldToken,
      maxRetries: 3,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return newToken;
      },
    });
    const results = await Promise.all([
      client.projectsGet("p1"),
      client.projectsGet("p2"),
      client.projectsGet("p3"),
    ]);
    expect(results.every((entry) => entry.projectId === "p1")).toBe(true);
    expect(refreshes).toBe(1);
  });

  test("TokenRefresher collapses a burst of callers into one provider call", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${calls}`;
    });
    const tokens = await Promise.all([
      refresher.get(),
      refresher.get(),
      refresher.get(),
      refresher.get(),
    ]);
    expect(new Set(tokens).size).toBe(1);
    expect(calls).toBe(1);
    expect(refresher.peek()).toBe("token-1");
  });

  test("a failed refresh is surfaced without leaking the rejected token", async () => {
    const secret = "old-token-value";
    const client = new CloudResourceManagerClient({
      fetch: fixedFetch(new Response("{}", { status: 401 })),
      accessToken: secret,
      maxRetries: 1,
      refreshToken: async () => {
        throw new Error(`refresh rejected for ${secret}`);
      },
    });
    const error = await client.projectsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
    }
  });
});

describe("redteam: endpoint table integrity", () => {
  test("every endpoint stays on the API origin", () => {
    const client = new CloudResourceManagerClient();
    for (const entry of SDK_ENDPOINTS) {
      const url = client.buildUrl(entry.path.replace(/\{[^}]+\}/g, "res/1"));
      expect(url.origin).toBe("https://cloudresourcemanager.googleapis.com");
      expect(url.pathname.startsWith("/v1/")).toBe(true);
    }
  });
});
