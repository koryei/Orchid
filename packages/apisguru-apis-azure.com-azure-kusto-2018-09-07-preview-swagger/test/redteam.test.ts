import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KustoManagementClient,
  type Cluster,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "kustorptest";
const CLUSTER = "KustoClusterRPTest4";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (call: number) => Response = () => new Response("{}", { status: 200 })
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("origin and host injection", () => {
  test("protocol-relative and backslash paths never reach fetch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KustoManagementClient({ fetch });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Protocol-relative path rejected");
    expect(() => client.buildUrl("/providers\\@evil.example")).toThrow("Unsafe path characters rejected");
    expect(() => client.buildUrl("/providers/%5c@evil.example")).toThrow("Unsafe path characters rejected");
    expect(calls).toHaveLength(0);
  });

  test("a non-http protocol base URL is refused before any request", () => {
    const client = new KustoManagementClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("Unsupported protocol");
  });
});

describe("path traversal in path parameters", () => {
  test("dot segments and encoded separators are rejected", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KustoManagementClient({ fetch });
    const hostile = ["../secrets", "..%2Fsecrets", "%2e%2e%2fsecrets", "a%2Fb", "..\\windows", "..", "%2E%2E"];
    for (const value of hostile) {
      await expect(client.getCluster(SUBSCRIPTION, RESOURCE_GROUP, value)).rejects.toThrow(
        "Path traversal segment rejected"
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("a benign name is still percent-encoded, not dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ok" }));
    const client = new KustoManagementClient({ fetch });
    await client.getCluster(SUBSCRIPTION, RESOURCE_GROUP, "cluster one");
    const path = new URL(calls[0]?.url ?? "").pathname;
    expect(path.endsWith("/cluster%20one")).toBe(true);
  });
});

describe("prototype pollution", () => {
  test("pollution keys in a JSON body are refused and the prototype stays clean", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KustoManagementClient({ fetch });
    const body = JSON.parse('{"__proto__":{"polluted":true}}') as Cluster;
    await expect(
      client.createOrUpdateCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, body)
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("nested constructor.prototype payloads are refused", async () => {
    const { fetch } = mockFetch();
    const client = new KustoManagementClient({ fetch });
    const body = JSON.parse('{"tags":{"constructor":{"prototype":{"x":1}}}}') as Cluster;
    await expect(
      client.createOrUpdateCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, body)
    ).rejects.toThrow("Prototype pollution key rejected");
  });

  test("query parameter pollution is refused", () => {
    const client = new KustoManagementClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers", query)).toThrow("Prototype pollution key rejected");
  });
});

describe("CRLF and header injection", () => {
  test("a token carrying CRLF is refused and never sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KustoManagementClient({ fetch, token: "secret\r\nX-Injected: yes", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("custom header values and names are validated", async () => {
    const { fetch, calls } = mockFetch();
    const injected = new KustoManagementClient({
      fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: yes" },
      maxRetries: 0,
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    const badName = new KustoManagementClient({
      fetch,
      headers: { "X Bad\r\nName": "value" },
      maxRetries: 0,
    });
    await expect(badName.listOperations()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("oversized and deeply nested MCP inputs", () => {
  test("an oversized string input is refused before parsing", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new KustoManagementClient({ fetch }));
    const result = await server.callTool("databases_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: "a".repeat(200_000),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input payload too large");
    expect(calls).toHaveLength(0);
  });

  test("a deeply nested input is refused", async () => {
    const { fetch } = mockFetch();
    const server = createMcpServer(new KustoManagementClient({ fetch }));
    const nested = JSON.parse(`${'{"a":'.repeat(40)}1${"}".repeat(40)}`);
    const result = await server.callTool("clusters_get", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input nesting too deep");
  });

  test("bounded Zod schemas reject very long identifiers and large arrays", async () => {
    const { fetch } = mockFetch();
    const server = createMcpServer(new KustoManagementClient({ fetch }));
    const longName = await server.callTool("clusters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: "c".repeat(50_000),
    });
    expect(longName.isError).toBe(true);

    const manyPrincipals = await server.callTool("databases_add_principals", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: "db",
      body: { value: Array.from({ length: 300 }, () => ({ name: "user" })) },
    });
    expect(manyPrincipals.isError).toBe(true);
  });
});

describe("token leakage and refresh races", () => {
  test("a token echoed by an upstream failure is redacted from the error", async () => {
    const token = "super-secret-bearer-value";
    const failing: FetchLike = async () => {
      throw new Error(`upstream refused credential ${token}`);
    };
    const client = new KustoManagementClient({ fetch: failing, token, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("HTTP failures never embed the bearer token", async () => {
    const token = "another-secret-token";
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new KustoManagementClient({ fetch, token, maxRetries: 0 });
    const error = await client.listClusters(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
    }
  });

  test("concurrent requests share a single token refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KustoManagementClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return "shared-token";
      },
    });
    await Promise.all([
      client.listOperations(),
      client.listClusters(SUBSCRIPTION),
      client.listClustersByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer shared-token")).toBe(true);
  });
});

describe("additional hostile inputs", () => {
  test("NUL bytes and control characters in path parameters are rejected", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KustoManagementClient({ fetch });
    await expect(client.getDatabase(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, "db\u0000.txt")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getDatabase(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, "db\nname")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a query value is refused", () => {
    const client = new KustoManagementClient();
    expect(() => client.buildUrl("/providers", { "api-version": "1\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("prototype pollution keys in MCP tool input are refused before Zod runs", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new KustoManagementClient({ fetch }));
    const polluted = JSON.parse('{"subscriptionId":"s","resourceGroupName":"r","clusterName":"c","__proto__":{"x":1}}');
    const result = await server.callTool("clusters_get", polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Prototype pollution key rejected: __proto__");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("unknown tool names are truncated instead of echoing a huge payload", async () => {
    const server = createMcpServer(new KustoManagementClient({ fetch: mockFetch().fetch }));
    const result = await server.callTool(`unknown-${"z".repeat(10_000)}`, {});
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").length).toBeLessThan(200);
  });
});
