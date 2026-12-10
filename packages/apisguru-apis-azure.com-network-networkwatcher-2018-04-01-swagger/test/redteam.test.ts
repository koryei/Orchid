import { describe, expect, test } from "bun:test";
import { ApiError, NetworkWatcherClient, type FetchLike } from "../src/client";
import {
  FORBIDDEN_KEYS,
  createSingleFlight,
  hasForbiddenKey,
  redactTokens,
  rejectUnsafeInput,
  safePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
} from "../src/guards";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "1e3ff1c0-771a-4119-a03b-be82a51e232d";
const RG = "rg1";
const NW = "nw1";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute, protocol-relative and backslash paths", () => {
    const client = new NetworkWatcherClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/subscriptions\\..\\evil.test")).toThrow("SSRF blocked");
  });

  test("rejects non-http base URLs so a hostile base cannot smuggle a scheme", () => {
    const client = new NetworkWatcherClient({ baseUrl: "javascript:alert(1)" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("host is never rewritten by a hostile path parameter", async () => {
    const { fetch, calls } = recordingFetch(() => json({ name: NW }));
    const client = new NetworkWatcherClient({ fetch });
    await client.networkWatchersGet(SUB, RG, "nw1@evil.test:8080");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname.includes("evil.test")).toBe(true);
    expect(url.pathname.endsWith("/nw1%40evil.test%3A8080")).toBe(true);
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-dot, encoded dots and encoded slashes in path parameters", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new NetworkWatcherClient({ fetch });
    await expect(client.networkWatchersGet(SUB, RG, "../../admin")).rejects.toThrow(
      "Path traversal sequence not allowed in path parameter"
    );
    await expect(client.networkWatchersGet(SUB, RG, "%2e%2e%2fadmin")).rejects.toThrow(
      "Path traversal sequence not allowed in path parameter"
    );
    await expect(client.connectionMonitorsGet(SUB, RG, NW, "cm%2F..%5Csecret")).rejects.toThrow(
      "Path traversal sequence not allowed in path parameter"
    );
  });

  test("safePathSegment encodes separators and rejects traversal", () => {
    expect(safePathSegment("a/b")).toBe("a%2Fb");
    expect(safePathSegment("a b")).toBe("a%20b");
    expect(() => safePathSegment("..")).toThrow("Path traversal sequence not allowed");
    expect(() => safePathSegment("")).toThrow("Path parameter must not be empty");
  });

  test("buildUrl rejects traversal sequences smuggled into the endpoint path", () => {
    const client = new NetworkWatcherClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/../providers")).toThrow("Path traversal sequence not allowed");
    expect(() => client.buildUrl("/subscriptions/%2e%2e/providers")).toThrow("Path traversal sequence not allowed");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizePayload drops __proto__/constructor/prototype keys", () => {
    const hostile: unknown = JSON.parse(
      '{"ok":1,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"nested":[{"prototype":1}]}'
    );
    const clean = sanitizePayload(hostile);
    expect(JSON.stringify(clean)).toBe('{"ok":1,"nested":[{}]}');
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(hasForbiddenKey(hostile)).toBe(true);
    expect(FORBIDDEN_KEYS.has("__proto__")).toBe(true);
  });

  test("SDK bodies never carry polluting keys onto the wire", async () => {
    const { fetch, calls } = recordingFetch(() => json({ name: NW }));
    const client = new NetworkWatcherClient({ fetch });
    const tags: Record<string, string> = JSON.parse('{"__proto__":"x","ok":"1"}');
    await client.networkWatchersUpdateTags(SUB, RG, NW, { tags });
    expect(calls[0]?.body).toBe('{"tags":{"ok":"1"}}');
    expect(({} as Record<string, unknown>)["ok"]).toBeUndefined();
  });

  test("MCP tool boundary rejects polluting payloads before the schema runs", async () => {
    const { fetch, calls } = recordingFetch(() => json({ name: NW }));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const hostile: unknown = JSON.parse(
      `{"subscriptionId":"${SUB}","resourceGroupName":"${RG}","networkWatcherName":"${NW}","body":{"tags":{"__proto__":{"polluted":true}}}}`
    );
    const result = await server.callTool("network_watchers_update_tags", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom headers and bearer tokens", async () => {
    const { fetch } = recordingFetch(() => json({ value: [] }));
    const headerClient = new NetworkWatcherClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } });
    await expect(headerClient.networkWatchersListAll(SUB)).rejects.toThrow("Invalid CRLF sequence");
    const tokenClient = new NetworkWatcherClient({ fetch, accessToken: "tok\r\nX-Injected: 1" });
    await expect(tokenClient.networkWatchersListAll(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects malformed header names", () => {
    expect(() => sanitizeHeaderName("X Bad Header")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Evil\r\nInjected")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Good-Header")).toBe("X-Good-Header");
    expect(sanitizeHeaderValue("fine")).toBe("fine");
  });
});

describe("redteam: ReDoS, oversized payload and deep nesting", () => {
  test("deeply nested input is rejected without exhausting the stack", () => {
    let deep: Record<string, unknown> = {};
    for (let index = 0; index < 400; index += 1) {
      deep = { child: deep };
    }
    expect(rejectUnsafeInput(deep)).toBe("Input nesting exceeds the allowed depth");
  });

  test("oversized input is rejected at the MCP boundary", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const result = await server.callTool("network_watchers_get", {
      subscriptionId: "a".repeat(600_000),
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input payload exceeds the maximum size");
    expect(calls).toHaveLength(0);
  });

  test("long adversarial strings validate in linear time", () => {
    const schema = tool("network_watchers_get").inputSchema;
    const hostile = `${"a".repeat(50_000)}%2e%2e/../${"b".repeat(50_000)}`;
    const started = performance.now();
    const parsed = schema.safeParse({ subscriptionId: hostile, resourceGroupName: RG, networkWatcherName: NW });
    const elapsed = performance.now() - started;
    expect(parsed.success).toBe(true);
    expect(elapsed < 1_000).toBe(true);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("ApiError messages redact bearer tokens", () => {
    const error = new ApiError("HTTP 401 for GET /x with Bearer abc.def-123", 401, {});
    expect(error.message).toBe("HTTP 401 for GET /x with Bearer [REDACTED]");
    expect(redactTokens("token sk_live_abcdefghijklmnopqrstuvwxyz012345")).toBe("token [REDACTED]");
  });

  test("MCP error results never echo the access token", async () => {
    const failing: FetchLike = async () => {
      throw new Error("network down for Bearer sekrit-token-value");
    };
    const server = createMcpServer(new NetworkWatcherClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("network_watchers_list_all", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes("sekrit-token-value")).toBe(false);
    expect(text.includes("[REDACTED]")).toBe(true);
  });

  test("concurrent 401s collapse into a single token refresh", async () => {
    let refreshCalls = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      if (authorization === "Bearer stale") {
        return new Response("{}", { status: 401 });
      }
      return json({ value: [] });
    };
    const client = new NetworkWatcherClient({
      fetch: fetchImpl,
      accessToken: "stale",
      refreshToken: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.networkWatchersListAll(SUB),
      client.networkWatchersListAll(SUB),
      client.networkWatchersListAll(SUB),
      client.networkWatchersListAll(SUB),
      client.networkWatchersListAll(SUB),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshCalls).toBe(1);
  });

  test("single-flight resets after a failed refresh so a later attempt can retry", async () => {
    let attempts = 0;
    const refresh = createSingleFlight(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "fresh";
    });
    await expect(refresh()).rejects.toThrow("refresh failed");
    await expect(refresh()).resolves.toBe("fresh");
    expect(attempts).toBe(2);
  });

  test("tools stay bound to their strict schemas after hardening", () => {
    const tools = createMcpTools(new NetworkWatcherClient({ fetch: recordingFetch(() => json({})).fetch }));
    expect(tools).toHaveLength(30);
    for (const entry of tools) {
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});
