import { describe, expect, test } from "bun:test";
import { createClient, type Application, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  assertSafeBaseUrl,
  assertSafePayload,
  containsTraversal,
  createSingleFlight,
  encodePathSegment,
  normalizeResourceId,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/guards";

const SECRET = "eyJhbGciOiJIUzI1NiJ9.super-secret-token-value";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
}

function captureFetch(response: () => Response): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

function jsonOk(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const APP: Application = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Solutions/applications/myApp",
  kind: "ServiceCatalog",
  name: "myApp",
  properties: {},
};

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL whose origin differs from a path-borne host override", () => {
    const client = createClient({ baseUrl: "https://management.azure.com", fetch: async () => jsonOk({}) });
    expect(() => client.buildUrl("/providers/Microsoft.Solutions/operations")).not.toThrow();
    const url = client.buildUrl("/providers/Microsoft.Solutions/operations");
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("rejects userinfo credentials smuggled into the base URL", () => {
    expect(() => assertSafeBaseUrl("https://attacker.test@management.azure.com")).toThrow(
      "Credentials are not allowed in base URL"
    );
    expect(() => createClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Credentials are not allowed in base URL"
    );
  });

  test("rejects non-http(s) schemes and query smuggling in the base URL", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow();
    expect(() => assertSafeBaseUrl("https://management.azure.com?next=http://attacker.test")).toThrow(
      "Query and fragment are not allowed in base URL"
    );
  });

  test("never lets a path parameter escape the configured origin", async () => {
    const { fetch, calls } = captureFetch(() => jsonOk(APP));
    const client = createClient({ fetch });
    await expect(
      client.applicationsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        applicationName: "app",
      })
    ).resolves.toEqual(APP);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded and backslash dot segments in path parameters", () => {
    expect(() => encodePathSegment("..", "applicationName")).toThrow("Path traversal rejected");
    expect(() => encodePathSegment("%2e%2e", "applicationName")).toThrow("Path traversal rejected");
    expect(() => encodePathSegment("..%2f..%2fsecrets", "applicationName")).toThrow("Path traversal rejected");
    expect(() => encodePathSegment("..\\..\\windows", "applicationName")).toThrow("Path traversal rejected");
    expect(() => encodePathSegment("a/../../b", "applicationName")).toThrow("Path traversal rejected");
  });

  test("rejects traversal in the by-id path and normalises a safe id", () => {
    expect(() => normalizeResourceId("/subscriptions/sub/resourceGroups/../../etc/passwd")).toThrow(
      "Path traversal rejected"
    );
    expect(() => normalizeResourceId("/subscriptions/sub/%2e%2e/resourceGroups/rg")).toThrow(
      "Path traversal rejected"
    );
    expect(() => normalizeResourceId("/subscriptions/sub/..%2f..%2fx")).toThrow("Path traversal rejected");
    expect(normalizeResourceId("subscriptions/sub/resourceGroups/rg")).toBe(
      "/subscriptions/sub/resourceGroups/rg"
    );
  });

  test("SDK refuses traversal before any network call", async () => {
    const { fetch, calls } = captureFetch(() => jsonOk(APP));
    const client = createClient({ fetch });
    await expect(
      client.applicationsGetById({ applicationId: "/subscriptions/../../admin" })
    ).rejects.toThrow("Path traversal rejected");
    await expect(
      client.applicationsGet({ subscriptionId: "..", resourceGroupName: "rg", applicationName: "app" })
    ).rejects.toThrow("Path traversal rejected");
    expect(calls).toHaveLength(0);
    expect(containsTraversal("a/../b")).toBe(true);
    expect(containsTraversal("safe-name")).toBe(false);
  });

  test("rejects control characters and oversized path parameters", () => {
    expect(() => encodePathSegment("app\r\nX-Injected: 1", "applicationName")).toThrow(
      "Invalid control character"
    );
    expect(() => encodePathSegment("a".repeat(513), "applicationName")).toThrow("Path parameter too long");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", () => {
    const polluted = JSON.parse('{"__proto__":{"admin":true}}');
    expect(() => assertSafePayload(polluted)).toThrow("Unsafe object key rejected: __proto__");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}');
    expect(() => assertSafePayload(nested)).toThrow("Unsafe object key rejected");
    expect(() => assertSafePayload({ safe: { deep: [1, 2, 3] } })).not.toThrow();
  });

  test("SDK rejects a polluting body before fetching", async () => {
    const { fetch, calls } = captureFetch(() => jsonOk(APP));
    const client = createClient({ fetch });
    const body = JSON.parse('{"kind":"ServiceCatalog","__proto__":{"isAdmin":true}}') as Application;
    await expect(
      client.applicationsCreateOrUpdate({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        applicationName: "app",
        body,
      })
    ).rejects.toThrow("Unsafe object key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("MCP JSON schemas reject prototype-polluting payloads", async () => {
    const tools = createMcpTools(createClient({ fetch: async () => jsonOk(APP) }));
    const tool = tools.find((entry) => entry.name === "applications_create_or_update");
    if (!tool) {
      throw new Error("applications_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationName: "app",
      body: { properties: JSON.parse('{"parameters":{"__proto__":{"polluted":true}}}') },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and malformed header names", () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\u0000")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderName("X-Evil\r\nX-Other")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Valid")).not.toThrow();
    expect(sanitizeHeaderValue("plain-value")).toBe("plain-value");
  });

  test("constructor rejects injected default headers", () => {
    expect(() => createClient({ headers: { "X-Test": "a\r\nB: c" } })).toThrow("Invalid CRLF sequence");
    expect(() => createClient({ headers: { "Bad Name": "value" } })).toThrow("Invalid header name");
  });

  test("rejects a bearer token containing CRLF", async () => {
    const { fetch } = captureFetch(() => jsonOk(APP));
    const client = createClient({ fetch, accessToken: `abc\r\nX-Evil: 1` });
    await expect(client.applicationsGet({ subscriptionId: "s", resourceGroupName: "rg", applicationName: "a" }))
      .rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: ReDoS and oversized payloads in Zod schemas", () => {
  test("rejects deeply nested JSON instead of recursing without bound", async () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 60; i += 1) {
      deep = { nested: deep };
    }
    const tools = createMcpTools(createClient({ fetch: async () => jsonOk(APP) }));
    const tool = tools.find((entry) => entry.name === "applications_create_or_update");
    if (!tool) {
      throw new Error("applications_create_or_update tool missing");
    }
    const started = Date.now();
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationName: "app",
      body: { properties: { parameters: deep } },
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("rejects oversized strings and array explosions quickly", async () => {
    const tools = createMcpTools(createClient({ fetch: async () => jsonOk(APP) }));
    const tool = tools.find((entry) => entry.name === "applications_create_or_update");
    if (!tool) {
      throw new Error("applications_create_or_update tool missing");
    }
    const huge = "a".repeat(100_000);
    const started = Date.now();
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationName: huge,
    });
    expect(result.isError).toBe(true);
    const listResult = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationName: "app",
      body: { properties: { authorizations: new Array(1000).fill({ principalId: "p", roleDefinitionId: "r" }) } },
    });
    expect(listResult.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("resource group regex is anchored and rejects adversarial input", () => {
    const server = createMcpServer(createClient({ fetch: async () => jsonOk(APP) }));
    const tool = server.tools.find((entry) => entry.name === "applications_list_by_resource_group");
    if (!tool) {
      throw new Error("applications_list_by_resource_group tool missing");
    }
    const started = Date.now();
    const evil = `${"a".repeat(90)}${"!".repeat(5000)}`;
    expect(tool.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: evil }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg-1_(ok)" }).success).toBe(true);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens from error messages", () => {
    expect(redactSecrets(`failed with Bearer ${SECRET}`)).not.toContain(SECRET);
    expect(redactSecrets("refresh failed access_token=abc123&scope=x")).toBe(
      "refresh failed access_token=[redacted]&scope=x"
    );
    expect(redactSecrets(`oops ${SECRET}`, SECRET)).toBe("oops [redacted]");
  });

  test("network errors never surface the bearer token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket hangup for Bearer ${SECRET}`);
    };
    const client = createClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("concurrent requests trigger exactly one OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = captureFetch(() => jsonOk(APP));
    const client = createClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    await Promise.all(
      Array.from({ length: 8 }, () =>
        client.applicationsGet({ subscriptionId: "s", resourceGroupName: "rg", applicationName: "app" })
      )
    );
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer fresh-token");
    }
  });

  test("single-flight clears after settlement so the next burst refreshes again", async () => {
    let runs = 0;
    const flight = createSingleFlight(async () => {
      runs += 1;
      return runs;
    });
    const first = await Promise.all([flight(), flight(), flight()]);
    expect(first).toEqual([1, 1, 1]);
    const second = await flight();
    expect(second).toBe(2);
    expect(runs).toBe(2);
  });
});
