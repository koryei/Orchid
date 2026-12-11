import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SUB = "00000000-0000-0000-0000-000000000000";
const AUTH = "Microsoft.Authorization";

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative and absolute path tricks cannot change the request origin", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const first = client.buildUrl("//evil.example/steal");
    expect(first.origin).toBe("https://management.azure.com");
    expect(first.hostname).toBe("management.azure.com");
    const second = client.buildUrl("https://evil.example/steal");
    expect(second.origin).toBe("https://management.azure.com");
    expect(second.pathname.startsWith("/https://evil.example/steal")).toBe(true);
  });

  test("rejects non-http(s) base urls and malformed base urls", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/providers/Microsoft.PolicyInsights/operations")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/providers/Microsoft.PolicyInsights/operations")
    ).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "not a url" }).buildUrl("/x")).toThrow("Invalid base URL");
  });

  test("keeps requests on the configured origin even when a path looks absolute", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.getMetadata(`subscriptions/${SUB}`);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw and encoded dot-dot segments in path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    expect(() => client.listQueryResultsForResourceGroup("../secrets", "latest")).toThrow("Unsafe path parameter");
    expect(() => client.listQueryResultsForResourceGroup("%2e%2e/..", "latest")).toThrow("Unsafe path parameter");
    expect(() => client.listQueryResultsForResourceGroup("..%2f..%2f", "latest")).toThrow("Unsafe path parameter");
    expect(() => client.listQueryResultsForResource("subscriptions/../..", "latest")).toThrow("Unsafe path parameter");
    expect(() => client.getMetadata("..\\..\\windows")).toThrow("Unsafe path parameter");
  });

  test("encodes encoded slashes so they cannot escape the segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listQueryResultsForResourceGroup("rg%2fadmin", "latest");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%252fadmin/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`
    );
    expect(pathname.includes("/admin/")).toBe(false);
  });

  test("rejects control characters and CRLF inside path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    expect(() => client.listQueryResultsForResourceGroup("rg\u0000x", "latest")).toThrow("control character");
    expect(() => client.listQueryResultsForResourceGroup("rg\r\nX: 1", "latest")).toThrow("CRLF");
    expect(() => client.getMetadata("subscriptions/x\u0001")).toThrow("control character");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ / constructor query keys", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const polluted = JSON.parse('{"top":1,"__proto__":{"isAdmin":true}}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", polluted)).toThrow("Unsafe object key");
    const ctor = JSON.parse('{"top":1,"constructor":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", ctor)).toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects malformed query parameter names", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/x", { "bad key": "v" })).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/x", { "k\r\nX-Injected": "v" })).toThrow("Invalid query parameter name");
  });

  test("MCP schemas reject prototype pollution payloads without mutating Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const payload = JSON.parse('{"policyStatesResource":"latest","__proto__":{"polluted":true}}') as unknown;
    const result = await server.callTool("policy_states_list_query_results_for_subscription", payload);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const ctorPayload = JSON.parse('{"policyStatesResource":"latest","constructor":{"prototype":{"x":1}}}') as unknown;
    const second = await server.callTool("policy_states_list_query_results_for_subscription", ctorPayload);
    expect(second.isError).toBe(true);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and NUL in custom header values", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
    const nulClient = new OrchidClient({ fetch, headers: { "X-Trace": "a\u0000b" } });
    await expect(nulClient.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects invalid header names and prototype keys", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    await expect(new OrchidClient({ fetch, headers: { "Bad Header": "v" } }).listOperations()).rejects.toThrow(
      "Invalid header name"
    );
    await expect(new OrchidClient({ fetch, headers: { "X\r\nY": "v" } }).listOperations()).rejects.toThrow(
      "Invalid header name"
    );
    const protoHeaders = JSON.parse('{"__proto__":"evil"}') as Record<string, string>;
    await expect(new OrchidClient({ fetch, headers: protoHeaders }).listOperations()).rejects.toThrow(
      "Unsafe object key"
    );
  });

  test("rejects CRLF in query option values", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    expect(() => client.buildUrl("/x", { "$filter": "a\r\nX-Injected: 1" })).toThrow("CRLF");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects oversized OData expressions and non-integer $top", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "policy_states_list_query_results_for_subscription");
    if (!tool) {
      throw new Error("subscription query tool missing");
    }
    const huge = "a".repeat(5000);
    expect(tool.inputSchema.safeParse({ policyStatesResource: "latest", filter: huge }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ policyStatesResource: "latest", filter: "a".repeat(1024) }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ policyStatesResource: "latest", top: 1.5 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ policyStatesResource: "latest", top: 5000 }).success).toBe(false);
  });

  test("rejects deeply nested payloads quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "policy_states_get_metadata");
    if (!tool) {
      throw new Error("metadata tool missing");
    }
    let nested: unknown = { scope: "subscriptions/x" };
    for (let i = 0; i < 200; i += 1) {
      nested = { scope: nested };
    }
    const started = Date.now();
    expect(tool.inputSchema.safeParse(nested).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("rejects oversized identifiers and control characters in identifiers", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "policy_states_get_metadata");
    if (!tool) {
      throw new Error("metadata tool missing");
    }
    expect(tool.inputSchema.safeParse({ scope: "a".repeat(4096) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ scope: "subscriptions/x\r\nX: 1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ scope: "subscriptions/x\u0000" }).success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts bearer tokens from surfaced error messages", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({
      fetch,
      headers: { Authorization: "Bearer super-secret-token" },
      maxRetries: 0,
    });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes("super-secret-token")).toBe(false);
    }
  });

  test("does not leak the token into MCP error results", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const client = new OrchidClient({ fetch, headers: { Authorization: "Bearer leak-me-please" }, maxRetries: 0 });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("leak-me-please")).toBe(false);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("concurrent OAuth refresh shares a single in-flight token request", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, tokenProvider, subscriptionId: SUB });
    await Promise.all([
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
    ]);
    expect(refreshes).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failed refresh does not poison later requests", async () => {
    let attempts = 0;
    const tokenProvider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "recovered";
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, tokenProvider });
    await expect(client.listOperations()).rejects.toThrow("refresh failed");
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer recovered");
  });
});

describe("redteam: hostile base url and dynamic paths", () => {
  test("userinfo in the base url never spoofs the Azure host", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com@evil.example" });
    const url = client.buildUrl("/x");
    expect(url.hostname).toBe("evil.example");
    expect(url.username).toBe("management.azure.com");
  });

  test("encodes hostile resource ids instead of letting them alter the path or query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listQueryResultsForResource(`subscriptions/${SUB}/resourceGroups/rg#1?x=1`, "latest");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%231%3Fx=1/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`
    );
    expect(url.searchParams.get("x")).toBeNull();
  });

  test("authorization namespace path parameters cannot smuggle traversal", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    expect(() => client.listQueryResultsForPolicyDefinition("../admin", "p1", "latest")).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.summarizeForSubscriptionLevelPolicyAssignment(AUTH, "a\\..\\b", "latest")).toThrow(
      "Unsafe path parameter"
    );
  });
});
