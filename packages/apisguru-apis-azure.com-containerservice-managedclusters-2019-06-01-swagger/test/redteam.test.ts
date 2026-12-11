import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike, type QueryValue } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { redactSecrets, sanitizeJsonPayload } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const CLUSTER_BASE = {
  subscriptionId: "subid1",
  resourceGroupName: "rg1",
  resourceName: "clustername1",
};

const OPERATIONS_PATH = "/providers/Microsoft.ContainerService/operations";

describe("red team: SSRF and origin override", () => {
  test("rejects javascript, file and gopher base URLs", () => {
    for (const baseUrl of ["javascript:alert(1)", "file:///etc/passwd", "gopher://internal:6379"]) {
      const client = new OrchidClient({ baseUrl });
      expect(() => client.buildUrl(OPERATIONS_PATH)).toThrow("Unsupported protocol");
    }
  });

  test("userinfo in the base URL cannot override the request origin", () => {
    const client = new OrchidClient({ baseUrl: "https://evil.test@management.azure.com" });
    const url = client.buildUrl(OPERATIONS_PATH);
    expect(url.host).toBe("management.azure.com");
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("rejects absolute and protocol-relative request paths", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("Absolute or protocol-relative");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Absolute or protocol-relative");
    expect(() => client.buildUrl("/ok\\..\\evil")).toThrow("Absolute or protocol-relative");
    expect(() => client.buildUrl("/providers/x\r\nHost: evil.test")).toThrow("Invalid characters");
    expect(() => client.buildUrl("/providers/evil.test@management.azure.com")).toThrow(
      "Origin override is not allowed"
    );
  });

  test("keeps every built URL on the configured origin", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(OPERATIONS_PATH, { "api-version": "2019-06-01" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("rejects hostile query parameter names and CRLF values", () => {
    const client = createClient();
    const protoKey = JSON.parse('{"__proto__":"polluted"}') as Record<string, QueryValue>;
    const ctorKey = JSON.parse('{"constructor":"polluted"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/x", protoKey)).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/providers/x", ctorKey)).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/providers/x", { "api-version": "1\r\nX-Injected: 1" })).toThrow(
      "Invalid characters in query parameter value"
    );
    expect(() => client.buildUrl("/providers/x", { "api-version": "z".repeat(600) })).toThrow(
      "Query parameter value too long"
    );
  });
});

describe("red team: path traversal", () => {
  const hostile = [
    "../../../etc/passwd",
    "..%2f..%2fetc%2fpasswd",
    "%2e%2e%2f%2e%2e%2fadmin",
    "%252e%252e%252fadmin",
    "..\\..\\windows\\system32",
    "a/b",
  ];

  test("rejects traversal payloads in cluster path parameters", () => {
    const client = createClient();
    for (const payload of hostile) {
      expect(() => client.managedClustersGet({ ...CLUSTER_BASE, resourceName: payload })).toThrow();
      expect(() => client.agentPoolsGet({ ...CLUSTER_BASE, agentPoolName: payload })).toThrow();
    }
  });

  test("rejects traversal payloads in subscription, group and role names", () => {
    const client = createClient();
    expect(() => client.managedClustersList({ subscriptionId: "../admin" })).toThrow("Path traversal");
    expect(() =>
      client.managedClustersListByResourceGroup({ subscriptionId: "s", resourceGroupName: "%2e%2e" })
    ).toThrow("Path traversal");
    expect(() =>
      client.managedClustersGetAccessProfile({ ...CLUSTER_BASE, roleName: "..%2fadmin" })
    ).toThrow();
  });

  test("rejects encoded slashes and control characters", () => {
    const client = createClient();
    expect(() => client.managedClustersGet({ ...CLUSTER_BASE, resourceName: "a%2Fb" })).toThrow(
      "Path separators are not allowed"
    );
    expect(() => client.managedClustersGet({ ...CLUSTER_BASE, resourceName: "a\u0000b" })).toThrow(
      "Control characters are not allowed"
    );
    expect(() => client.managedClustersGet({ ...CLUSTER_BASE, resourceName: "{template}" })).toThrow(
      "Template syntax is not allowed"
    );
  });

  test("rejects oversized path parameters without sending a request", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      calls.push(String(input));
      return json({});
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await expect(
      client.managedClustersGet({ ...CLUSTER_BASE, resourceName: "a".repeat(4096) })
    ).rejects.toThrow("Path parameter too long");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ in outgoing JSON bodies", () => {
    const hostile = JSON.parse('{"location":"x","__proto__":{"polluted":true}}');
    expect(() => sanitizeJsonPayload(hostile)).toThrow("Prototype pollution key rejected");
  });

  test("rejects constructor.prototype chains in outgoing JSON bodies", () => {
    const hostile = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}');
    expect(() => sanitizeJsonPayload(hostile)).toThrow("Prototype pollution key rejected");
  });

  test("does not pollute Object.prototype through the SDK request path", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"location":"x","__proto__":{"polluted":"yes"}}');
    await expect(client.managedClustersCreateOrUpdate(CLUSTER_BASE, body)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    const probe = {} as Record<string, unknown>;
    expect(probe.polluted).toBeUndefined();
  });

  test("MCP tools refuse prototype pollution input", () => {
    const server = createMcpServer(createClient());
    const hostile = JSON.parse('{"subscriptionId":"s","__proto__":{"polluted":true}}');
    return expect(server.callTool("managed_clusters_list", hostile)).resolves.toMatchObject({
      isError: true,
    });
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in configured custom headers", async () => {
    const client = new OrchidClient({ headers: { "X-Test": "a\r\nSet-Cookie: pwned=1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF in the bearer token", async () => {
    const client = new OrchidClient({ accessToken: "tok\r\nX-Injected: yes" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects invalid header names", async () => {
    const client = new OrchidClient({ headers: { "Bad Header\r\n": "value" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid header name");
  });

  test("caller supplied Authorization header cannot override the token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessToken: "real-token",
      headers: { Authorization: "Bearer attacker-token" },
    });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer real-token");
  });

  test("no header name or value ever contains a line break", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "abc", headers: { "X-Trace": "ok" } });
    await client.operationsList();
    const headers = calls[0]?.headers ?? new Headers();
    for (const [name, value] of headers) {
      expect(name.includes("\r") || name.includes("\n")).toBe(false);
      expect(value.includes("\r") || value.includes("\n")).toBe(false);
    }
  });
});

describe("red team: ReDoS, oversized payload and deep nesting", () => {
  test("MCP schemas reject oversized string fields quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "managed_clusters_list");
    if (!tool) {
      throw new Error("tool missing");
    }
    const started = Date.now();
    const result = tool.inputSchema.safeParse({ subscriptionId: "a".repeat(200_000) });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("MCP schemas reject deeply nested payloads", () => {
    let nested: unknown = { polluted: true };
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { level: nested };
    }
    const tool = MCP_TOOLS.find((entry) => entry.name === "managed_clusters_create_or_update");
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = tool.inputSchema.safeParse({
      ...CLUSTER_BASE,
      body: { location: "x", properties: nested },
    });
    expect(result.success).toBe(false);
  });

  test("MCP schemas reject malformed api-version values", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("tool missing");
    }
    expect(tool.inputSchema.safeParse({ apiVersion: "../../etc" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ apiVersion: "2019-06-01" }).success).toBe(true);
  });

  test("oversized response bodies are refused", async () => {
    const { fetch } = mockFetch(() => new Response("x".repeat(2_000_000), { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("JSON payload too large");
  });

  test("oversized request bodies are refused before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const big = { location: "x", tags: { blob: "y".repeat(1_500_000) } };
    await expect(client.managedClustersCreateOrUpdate(CLUSTER_BASE, big)).rejects.toThrow(
      "JSON payload too large"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red team: token leakage and OAuth refresh race", () => {
  test("redactSecrets removes bearer tokens and secret fields", () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
    const redacted = redactSecrets(
      `Authorization: Bearer ${token} password=hunter2 {"secret":"s3cr3t"}`
    );
    expect(redacted).not.toContain(token);
    expect(redacted).not.toContain("hunter2");
    expect(redacted).not.toContain("s3cr3t");
    expect(redacted).toContain("[redacted]");
  });

  test("transport errors never echo the bearer token", async () => {
    const token = "super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed while sending Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").not.toContain(token);
  });

  test("ApiError messages never echo the bearer token", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client.managedClustersGet(CLUSTER_BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof Error ? error.message : "").not.toContain(token);
  });

  test("MCP error results never echo a token from the input", async () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
    const server = createMcpServer(createClient());
    const result = await server.callTool("managed_clusters_get", {
      ...CLUSTER_BASE,
      apiVersion: token,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(token);
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessTokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "fresh-token";
      },
    });
    await expect(client.operationsList()).rejects.toThrow("refresh failed");
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});
