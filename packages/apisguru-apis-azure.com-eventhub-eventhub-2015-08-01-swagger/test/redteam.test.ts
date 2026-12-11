import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, redact, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const NS_ARGS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  namespaceName: "sdk-Namespace",
};

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("red team: SSRF and origin override", () => {
  test("rejects protocol downgrade, origin override and userinfo", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.EventHub/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Credentials in base URL are not allowed"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.test/providers/Microsoft.EventHub/operations")).toThrow(
      "Invalid endpoint path (SSRF blocked)"
    );
    expect(() => client.buildUrl("/\\evil.test/providers/Microsoft.EventHub/operations")).toThrow(
      "Invalid endpoint path (SSRF blocked)"
    );
    expect(() => client.buildUrl("/providers/Microsoft.EventHub/operations\r\nHost: evil.test")).toThrow(
      "Invalid endpoint path (SSRF blocked)"
    );
    expect(client.buildUrl("/providers/Microsoft.EventHub/operations").origin).toBe(
      "https://management.azure.com"
    );
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const hostile = new OrchidClient({ fetch });
    await expect(
      hostile.namespacesListBySubscription({ subscriptionId: "https://evil.test" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(hostile.namespacesListBySubscription({ subscriptionId: "a/b" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red team: path traversal", () => {
  test("rejects encoded, double-encoded and separator traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = ["..", "../..", "%2e%2e", "%2E%2E%2F", "%252e%252e", "..\\..", "ns/../other", "ns\u0000"];
    for (const namespaceName of hostile) {
      await expect(client.namespacesGet({ ...NS_ARGS, namespaceName })).rejects.toThrow(
        "Unsafe path parameter"
      );
    }
    expect(calls).toHaveLength(0);
    expect(() => client.buildUrl("/subscriptions/sub/../../providers")).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => client.buildUrl("/subscriptions/%2e%2e/providers")).toThrow(
      "Path traversal segment rejected"
    );
  });

  test("benign names are percent-encoded rather than dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.namespacesGet({ ...NS_ARGS, namespaceName: "ns name:1" });
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventHub/namespaces/ns%20name%3A1"
    );
  });
});

describe("red team: prototype pollution", () => {
  test("drops __proto__ and constructor keys from JSON responses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(
          '{"value":[{"name":"ns"}],"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}',
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    const client = new OrchidClient({ fetch });
    const result = (await client.namespacesListBySubscription({ subscriptionId: "sub" })) as Record<
      string,
      unknown
    >;
    const probe = {} as Record<string, unknown>;
    expect(probe["polluted"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(result, "constructor")).toBe(false);
    expect(result["value"]).toEqual([{ name: "ns" }]);
  });

  test("strips polluting keys from bodies and rejects polluting query names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"location":"West US","__proto__":{"x":1},"constructor":{"y":2}}') as {
      location: string;
    } & Record<string, unknown>;
    await client.namespacesCreateOrUpdate({ ...NS_ARGS, body });
    expect(calls[0]?.body).toBe('{"location":"West US"}');
    const pollutingQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.EventHub/operations", pollutingQuery)).toThrow(
      "Forbidden query parameter"
    );
    expect(() =>
      client.buildUrl("/providers/Microsoft.EventHub/operations", { constructor: "x" })
    ).toThrow("Forbidden query parameter");
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF values and forbidden header names", async () => {
    expect(() => new OrchidClient({ headers: { "X-Test": "a\r\nX-Injected: 1" } })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => new OrchidClient({ headers: { Host: "evil.test" } })).toThrow("Forbidden header");
    expect(() => new OrchidClient({ headers: { "Bad Header": "x" } })).toThrow("Invalid header name");
    const { fetch, calls } = mockFetch(() => json({}));
    const crlfToken = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(crlfToken.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("sends exactly one Authorization header for a clean token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "clean-token", headers: { "X-Trace": "abc" } });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer clean-token");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });
});

describe("red team: denial of service", () => {
  test("rejects oversized response bodies before buffering them", async () => {
    const { fetch } = mockFetch(() => json({ value: "x".repeat(2048) }));
    const client = new OrchidClient({ fetch, maxResponseBytes: 256, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Response body exceeds size limit");
    }
  });

  test("rejects deeply nested request bodies before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    await expect(
      client.namespacesUpdate({ ...NS_ARGS, body: { tags: deep as unknown as Record<string, string> } })
    ).rejects.toThrow("nesting exceeds");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject oversized, deep and wide inputs quickly", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const namespacesGet = tools.find((tool) => tool.name === "namespaces_get");
    if (!namespacesGet) {
      throw new Error("namespaces_get tool missing");
    }
    const started = Date.now();
    const huge = await namespacesGet.handler({ ...NS_ARGS, namespaceName: "a".repeat(5_000_000) });
    expect(huge.isError).toBe(true);
    let deep: Record<string, unknown> = { subscriptionId: "sub" };
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    const nested = await namespacesGet.handler(deep);
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("nesting deeper than");
    const wide = Array.from({ length: 5_000 }, (_, index) => index);
    const bomb = await namespacesGet.handler({ ...NS_ARGS, apiVersion: wide });
    expect(bomb.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("red team: token leakage and OAuth refresh race", () => {
  test("error messages and bodies never echo credentials", async () => {
    const secret = "super-secret-token";
    const { fetch } = mockFetch(() =>
      json({ code: 401, message: `Bearer ${secret} rejected`, primaryKey: secret }, 401)
    );
    const client = new OrchidClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(JSON.stringify(error.body)).not.toContain(secret);
      expect(JSON.stringify(error.body)).toContain("[redacted]");
    }
    expect(redact(`Authorization: Bearer ${secret}`)).not.toContain(secret);
  });

  test("concurrent calls share a single in-flight token refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `rotated-${refreshes}`;
      },
    });
    await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer rotated-1")).toBe(true);
  });

  test("MCP tool errors are redacted and unknown tools are reported safely", async () => {
    const secret = "mcp-secret-token";
    const { fetch } = mockFetch(() => json({ message: `Bearer ${secret} expired` }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: secret, maxRetries: 0 }));
    const failure = await server.callTool("namespaces_get", NS_ARGS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).not.toContain(secret);
    const unknown = await server.callTool("../../etc/passwd", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});

describe("red team: parity is preserved after hardening", () => {
  test("SDK and MCP still expose every endpoint exactly once", () => {
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(sdkKeys).toHaveLength(29);
    expect(mcpKeys).toHaveLength(29);
    expect(new Set(sdkKeys).size).toBe(29);
    expect(new Set(mcpKeys).size).toBe(29);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
  });
});
