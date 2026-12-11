/**
 * Hostile-input regression suite (red-team).
 *
 * Every test feeds an attack payload through the public surface and asserts
 * that the SDK, the MCP server or the token provider refuses or neutralises
 * it: no request leaves the process, no origin is redirected, no prototype is
 * mutated and no credential is echoed back in an error message.
 */
import { describe, expect, test } from "bun:test";
import { SingleFlightTokenProvider, createTokenProvider } from "../src/auth";
import { ApiError, OrchidClient, type ClientOptions, type FetchLike } from "../src/client";
import { jsonSafetyError, segmentSafetyError } from "../src/guard";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "12345678-1234-1234-1234-123456789098";
const scope = { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "cluster" };

interface Recorder {
  readonly calls: string[];
  readonly fetch: FetchLike;
}

function recorder(): Recorder {
  const calls: string[] = [];
  const fetch: FetchLike = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push(url.toString());
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { calls, fetch };
}

function makeClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ ...options, fetch: options.fetch ?? recorder().fetch });
}

describe("SSRF and origin override", () => {
  test("a path parameter carrying a full URL stays on the pinned origin", async () => {
    const rec = recorder();
    const client = makeClient({ fetch: rec.fetch });
    await expect(
      client.clustersGet({ ...scope, clusterName: "https://evil.test/steal" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(rec.calls).toHaveLength(0);
  });

  test("authority injection with @ and a port is refused", async () => {
    const rec = recorder();
    const client = makeClient({ fetch: rec.fetch });
    for (const payload of ["//evil.test", "\\\\evil.test", "https://evil.test@127.0.0.1:8080/"]) {
      await expect(client.databasesGet({ ...scope, databaseName: payload })).rejects.toThrow();
    }
    expect(rec.calls).toHaveLength(0);
  });

  test("an @ and port payload cannot move the request off the pinned origin", async () => {
    const rec = recorder();
    const client = makeClient({ fetch: rec.fetch });
    await client.databasesGet({ ...scope, databaseName: "evil.test@127.0.0.1:8080" });
    const resolved = new URL(rec.calls[0] ?? "");
    expect(resolved.origin).toBe("https://management.azure.com");
    expect(resolved.host).toBe("management.azure.com");
    expect(resolved.pathname.endsWith("/databases/evil.test%40127.0.0.1%3A8080")).toBe(true);
  });

  test("a non-http protocol base URL is refused", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("Unsupported protocol");
    const gopher = new OrchidClient({ baseUrl: "gopher://evil.test" });
    expect(() => gopher.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("Unsupported protocol");
  });

  test("a base URL with embedded credentials or a query is refused", () => {
    const withCreds = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => withCreds.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("must not embed credentials");
    const withQuery = new OrchidClient({ baseUrl: "https://management.azure.com/?next=https://evil.test" });
    expect(() => withQuery.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("must not contain a query");
  });

  test("a government-cloud base URL keeps requests under its own origin", async () => {
    const rec = recorder();
    const client = makeClient({ baseUrl: "https://management.usgovcloudapi.net", fetch: rec.fetch });
    await client.operationsList();
    const resolved = new URL(rec.calls[0] ?? "");
    expect(resolved.origin).toBe("https://management.usgovcloudapi.net");
    expect(resolved.pathname).toBe("/providers/Microsoft.Kusto/operations");
  });
});

describe("path traversal", () => {
  const payloads = [
    "../../../etc/passwd",
    "..%2f..%2fadmin",
    "%2e%2e%2f%2e%2e%2fadmin",
    "%252e%252e%252fadmin",
    "..\\..\\windows",
    "cluster/../../start",
  ];

  test("raw, encoded and double-encoded traversal payloads are all refused", () => {
    const client = makeClient();
    for (const payload of payloads) {
      expect(segmentSafetyError(payload)).not.toBeNull();
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: payload })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("traversal through an MCP tool handler never reaches the network", async () => {
    const rec = recorder();
    const server = createMcpServer(makeClient({ fetch: rec.fetch }));
    for (const payload of payloads) {
      const result = await server.callTool("databases_get", { ...scope, databaseName: payload });
      expect(result.isError).toBe(true);
    }
    expect(rec.calls).toHaveLength(0);
  });

  test("a benign name containing dots is still accepted", () => {
    expect(segmentSafetyError("KustoClusterRPTest4.v2")).toBeNull();
    const client = makeClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a.b.c" });
    expect(url.pathname).toBe("/subscriptions/a.b.c/x");
  });
});

describe("prototype pollution", () => {
  test("a __proto__ key in a tool payload does not mutate Object.prototype", async () => {
    const server = createMcpServer(makeClient());
    const polluted = JSON.parse('{"subscriptionId": "sub", "__proto__": {"polluted": true}}') as object;
    const result = await server.callTool("clusters_list", polluted);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("constructor.prototype payloads are rejected by the JSON guard", () => {
    const payload = JSON.parse('{"constructor": {"prototype": {"polluted": true}}}') as unknown;
    expect(jsonSafetyError(payload)).not.toBeNull();
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("a request body carrying __proto__ is refused before any request", async () => {
    const rec = recorder();
    const client = makeClient({ fetch: rec.fetch });
    const body = JSON.parse('{"__proto__": {"isAdmin": true}, "kind": "ReadWrite"}') as { kind: string };
    await expect(client.databasesUpdate({ ...scope, databaseName: "db", body })).rejects.toThrow("Forbidden JSON key");
    expect(rec.calls).toHaveLength(0);
  });

  test("a benign nested body is accepted and forwarded", async () => {
    const rec = recorder();
    const client = makeClient({ fetch: rec.fetch });
    const body = { kind: "ReadWrite", properties: { softDeletePeriod: "P1D", hotCachePeriod: "P1D" } };
    await client.databasesUpdate({ ...scope, databaseName: "db", body });
    expect(rec.calls).toHaveLength(1);
  });
});

describe("CRLF and header injection", () => {
  test("CRLF in a custom header value is rejected", async () => {
    const rec = recorder();
    for (const value of ["value\r\nInjected: 1", "value\nInjected: 1"]) {
      const client = makeClient({ headers: { "x-trace": value }, fetch: rec.fetch });
      await expect(client.operationsList()).rejects.toThrow("CRLF");
    }
    expect(rec.calls).toHaveLength(0);
  });

  test("a header name with separators is rejected", async () => {
    const rec = recorder();
    const client = makeClient({ headers: { "x-trace: injected": "1" }, fetch: rec.fetch });
    await expect(client.operationsList()).rejects.toThrow("Invalid header name");
    expect(rec.calls).toHaveLength(0);
  });

  test("CRLF in the bearer token is rejected and no request is sent", async () => {
    const rec = recorder();
    const client = makeClient({ authToken: "Bearer abc\r\nX-Admin: true", fetch: rec.fetch });
    await expect(client.operationsList()).rejects.toThrow("CRLF");
    expect(rec.calls).toHaveLength(0);
  });

  test("CRLF from a lazy auth provider is rejected", async () => {
    const rec = recorder();
    const client = makeClient({ getAuthHeader: () => "Bearer abc\nX-Admin: true", fetch: rec.fetch });
    await expect(client.operationsList()).rejects.toThrow("CRLF");
    expect(rec.calls).toHaveLength(0);
  });
});

describe("ReDoS and oversized payloads", () => {
  test("deeply nested JSON is refused by the guard", () => {
    let nested = "{}";
    for (let i = 0; i < 40; i += 1) {
      nested = `{"a":${nested}}`;
    }
    expect(jsonSafetyError(JSON.parse(nested) as unknown)).toContain("nested too deeply");
  });

  test("an oversized array payload is refused by the node budget", () => {
    const wide = JSON.parse(JSON.stringify(Array.from({ length: 6000 }, () => ({ a: 1 })))) as unknown;
    expect(jsonSafetyError(wide)).toContain("node budget");
  });

  test("an oversized body is refused before any request", async () => {
    const rec = recorder();
    const client = makeClient({ fetch: rec.fetch });
    const huge = { kind: "ReadWrite", properties: { blob: "x".repeat(9000) } };
    await expect(client.databasesUpdate({ ...scope, databaseName: "db", body: huge })).rejects.toThrow("too long");
    expect(rec.calls).toHaveLength(0);
  });

  test("Zod schemas reject oversized path parameters without catastrophic backtracking", () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.name === "clusters_get");
    if (!tool) {
      throw new Error("clusters_get tool missing");
    }
    const started = Date.now();
    const result = tool.inputSchema.safeParse({ ...scope, clusterName: `${"a-".repeat(20_000)}b` });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(result.success).toBe(false);
  });

  test("an oversized api-version is rejected", () => {
    const client = makeClient({ apiVersion: "2019-11-09&redirect=https://evil.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("Invalid api-version");
  });
});

describe("credential leakage and OAuth races", () => {
  test("an ApiError never echoes the bearer token", async () => {
    const secret = "Bearer super-secret-token-value";
    const client = new OrchidClient({
      authToken: secret,
      maxRetries: 0,
      fetch: async () => new Response(JSON.stringify({ error: { code: "Unauthorized" } }), { status: 401 }),
    });
    const error = await client.clustersGet(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("super-secret-token-value");
    expect(message).toContain("HTTP 401");
  });

  test("a credential embedded in an upstream error is redacted in the message", () => {
    const error = new ApiError(
      "upstream said token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl leaked",
      500,
      {}
    );
    expect(error.message).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(error.message).toContain("[REDACTED]");
  });

  test("concurrent refreshes still perform exactly one exchange and never leak a stale token", async () => {
    let exchanges = 0;
    const provider = createTokenProvider(async () => {
      exchanges += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      return { accessToken: `token-${exchanges}` };
    });
    const headers = await Promise.all(Array.from({ length: 50 }, () => provider.getAuthHeader()));
    expect(exchanges).toBe(1);
    expect(new Set(headers).size).toBe(1);
    expect(headers[0]).toBe("Bearer token-1");
  });

  test("a failed exchange rejects every waiter and leaks no token", async () => {
    const provider = new SingleFlightTokenProvider(async () => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      throw new Error("refresh failed for Bearer abcdef123456");
    });
    const results = await Promise.all(
      Array.from({ length: 10 }, () => provider.getToken().catch((err: unknown) => err))
    );
    for (const entry of results) {
      expect(entry instanceof Error).toBe(true);
      const message = entry instanceof Error ? entry.message : "";
      expect(message).not.toContain("abcdef123456");
    }
    expect(provider.isRefreshing).toBe(false);
    expect(provider.cachedToken).toBeUndefined();
  });
});
