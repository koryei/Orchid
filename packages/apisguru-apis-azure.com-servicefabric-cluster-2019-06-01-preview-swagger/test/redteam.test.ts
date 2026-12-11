import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  assertSafeEndpointPath,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  isSafeJson,
  isSafePathParam,
  redact,
} from "../src/security";

const SECRET = "super-secret-bearer-token";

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

const CLUSTER_PARAMS = { subscriptionId: "sub", resourceGroupName: "resRg", clusterName: "myCluster" };

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL with embedded credentials or a non-http protocol", () => {
    const credentialed = new OrchidClient({ baseUrl: "https://user:pass@evil.test" });
    expect(() => credentialed.buildUrl("/providers/Microsoft.ServiceFabric/operations")).toThrow(
      "Base URL must not embed credentials"
    );
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/providers/Microsoft.ServiceFabric/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("pins every request to the configured origin and ignores an injected host", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.clustersGet({ ...CLUSTER_PARAMS, clusterName: "cluster@evil.test" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/resRg/providers/Microsoft.ServiceFabric/clusters/cluster%40evil.test"
    );
  });

  test("buildUrl refuses a protocol-relative path that would leave the origin", () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("//evil.test/providers")).toThrow("Protocol-relative path rejected");
    expect(() => client.buildUrl("/ok/../secret")).toThrow("Path traversal rejected in endpoint path");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects dot segments, encoded slashes and encoded dot dots", () => {
    for (const value of ["../../admin", "a/../b", "%2e%2e%2fsecret", "..\\windows", "x%00y"]) {
      expect(isSafePathParam(value)).toBe(false);
      expect(() => assertSafePathParam("clusterName", value)).toThrow();
    }
    expect(isSafePathParam("myCluster")).toBe(true);
  });

  test("the SDK never emits a traversed path even for hostile input", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const error = await client
      .clustersGet({ ...CLUSTER_PARAMS, clusterName: "../../subscriptions/other" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Path traversal rejected");
    }
    expect(calls).toHaveLength(0);
  });

  test("MCP schema rejects traversal before any request is issued", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("clusters_get", {
      ...CLUSTER_PARAMS,
      clusterName: "..%2f..%2fadmin",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });

  test("assertSafeEndpointPath only accepts absolute, dot-free templates", () => {
    expect(assertSafeEndpointPath("/providers/x")).toBe("/providers/x");
    expect(() => assertSafeEndpointPath("providers/x")).toThrow("Endpoint path must be absolute");
    expect(() => assertSafeEndpointPath("/a/./b")).toThrow("Path traversal rejected in endpoint path");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype payloads", () => {
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}');
    const constructorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(isSafeJson(protoPayload)).toBe(false);
    expect(isSafeJson(constructorPayload)).toBe(false);
    expect(() => assertSafeJson(protoPayload)).toThrow("Forbidden JSON key: __proto__");
    expect(() => assertSafeJson(constructorPayload)).toThrow("Forbidden JSON key: constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the SDK rejects a polluting body before sending it", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.clustersCreate({ ...CLUSTER_PARAMS, body: JSON.parse('{"__proto__":{"x":1}}') })
    ).rejects.toThrow("Forbidden JSON key");
    expect(calls).toHaveLength(0);
  });

  test("MCP clusters_create schema neutralises a polluting body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("clusters_create", {
      ...CLUSTER_PARAMS,
      body: JSON.parse('{"constructor":{"prototype":{"polluted":true}}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and control characters in header values", () => {
    expect(() => assertSafeHeader("X-Test", "a\r\nInjected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow("Control character in header value");
    expect(() => assertSafeHeader("Bad Header", "ok")).toThrow("Invalid header name");
    expect(assertSafeHeader("X-Test", "safe-value")).toBe("safe-value");
  });

  test("refuses a CRLF bearer token and CRLF custom headers before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tokenClient = new OrchidClient({ fetch, accessToken: `${SECRET}\r\nX-Injected: 1` });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const headerClient = new OrchidClient({ fetch, headers: { "X-Test": "v\nX-Evil: 1" } });
    await expect(headerClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(client.operationsList({ apiVersion: "2019-06-01-preview\r\nX: 1" })).rejects.toThrow(
      "Control characters in query parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("bounds path parameters", () => {
    expect(isSafePathParam("a".repeat(257))).toBe(false);
    expect(() => assertSafePathParam("subscriptionId", "a".repeat(257))).toThrow("Path parameter too long");
    expect(() => assertSafePathParam("subscriptionId", "a".repeat(256))).not.toThrow();
  });

  test("refuses deeply nested JSON payloads", () => {
    let nested = "1";
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const deep = JSON.parse(nested);
    expect(isSafeJson(deep)).toBe(false);
    expect(() => assertSafeJson(deep)).toThrow("JSON payload nesting too deep");
  });

  test("MCP schema rejects oversized path parameters without backtracking", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "clusters_get");
    if (!tool) {
      throw new Error("clusters_get tool missing");
    }
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({ ...CLUSTER_PARAMS, subscriptionId: "a".repeat(10_000) });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: token leakage", () => {
  test("network errors never echo the bearer token", async () => {
    const leaky: FetchLike = async () => {
      throw new Error(`connect failed for bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: leaky, accessToken: SECRET, maxRetries: 0 });
    const error = await client.clustersGet(CLUSTER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("MCP error results are scrubbed of the token", async () => {
    const leaky: FetchLike = async () => {
      throw new Error(`upstream rejected ${SECRET}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: leaky, accessToken: SECRET, maxRetries: 0 }));
    const result = await server.callTool("clusters_get", CLUSTER_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });

  test("redact removes every known secret and keeps short values intact", () => {
    expect(redact(`token=${SECRET} again ${SECRET}`, [SECRET])).toBe("token=[redacted] again [redacted]");
    expect(redact("abc", ["abc", undefined])).toBe("abc");
  });

  test("concurrent refreshes cannot leak a rotated token into another client's headers", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return json({});
    };
    const tokens = ["token-one", "token-two", "token-three"];
    const clients = tokens.map((token) => new OrchidClient({ fetch: fetchImpl, accessToken: token }));
    await Promise.all(clients.map((client) => client.clustersGet(CLUSTER_PARAMS)));
    expect(seen).toHaveLength(tokens.length);
    for (const header of seen) {
      expect(tokens.map((token) => `Bearer ${token}`)).toContain(header);
    }
    expect(new Set(seen).size).toBe(tokens.length);
  });
});
