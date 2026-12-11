import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type FetchLike,
  type JsonObject,
  type PathParams,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "../src/mcp";
import { MAX_DEPTH, inspectJson, redactSecrets, sanitizeJson } from "../src/sanitize";
import { json, mockFetch } from "./abort.tmp";

const WATCHER: PathParams = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  networkWatcherName: "nw1",
};

const WATCHER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";

/** Build hostile input without suppression directives. */
function hostile<T>(source: string): T {
  return JSON.parse(source) as T;
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool: ${name}`);
  }
  return found;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects an absolute path that would replace the API origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://evil.test/steal", {})).toThrow("Path must be relative");
    expect(() => client.buildUrl("//evil.test/steal", {})).toThrow("Path must be relative");
  });

  test("rejects base URLs carrying embedded credentials", () => {
    const client = new OrchidClient({ baseUrl: "https://user:secret@management.azure.com" });
    expect(() => client.buildUrl(WATCHER_TEMPLATE, WATCHER)).toThrow("Credentials in URL are not allowed");
  });

  test("keeps the origin fixed for hostile path parameter values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const value of ["evil.test", "evil.test:443", "a@evil.test"]) {
      await client.networkWatchersGet({ ...WATCHER, subscriptionId: value });
    }
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).toBe("management.azure.com");
    }
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/subscriptions/evil.test/");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.networkWatchersGet({ ...WATCHER, resourceGroupName: ".." })).rejects.toThrow(
      "Path traversal blocked"
    );
    await expect(client.networkWatchersGet({ ...WATCHER, resourceGroupName: "." })).rejects.toThrow(
      "Path traversal blocked"
    );
  });

  test("encodes traversal and slash smuggling into a single segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.networkWatchersGet({ ...WATCHER, networkWatcherName: "%2e%2e" });
    await client.networkWatchersGet({ ...WATCHER, networkWatcherName: "..%2f..%2fadmin" });
    await client.networkWatchersGet({ ...WATCHER, networkWatcherName: "a/../../b" });
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      const segments = new URL(call.url).pathname.split("/");
      expect(segments).not.toContain("..");
      expect(segments).not.toContain("admin");
    }
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/networkWatchers/%252e%252e");
  });

  test("rejects control characters and oversized segments", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(WATCHER_TEMPLATE, { ...WATCHER, networkWatcherName: "nw\n1" })).toThrow(
      "Invalid control character in path parameter"
    );
    expect(() => client.buildUrl(WATCHER_TEMPLATE, { ...WATCHER, networkWatcherName: "x".repeat(300) })).toThrow(
      "Invalid path parameter length"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ keys in MCP bodies", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const polluted = hostile<{ body: JsonObject }>('{"body":{"__proto__":{"polluted":true}}}');
    const result = await server.callTool("network_watchers_get_topology", { ...WATCHER, ...polluted });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects constructor/prototype keys anywhere in a payload", () => {
    const nested = hostile<JsonObject>('{"a":{"constructor":{"prototype":{"x":1}}}}');
    expect(inspectJson(nested)).toBe("Unsafe object key rejected");
    const inArray = hostile<JsonObject>('{"b":[{"__proto__":{"y":2}}]}');
    expect(inspectJson(inArray)).toBe("Unsafe object key rejected");
  });

  test("returns a clean copy for safe payloads", () => {
    const clean = sanitizeJson({ keep: 1, nested: [{ ok: true }] });
    expect(clean).toEqual({ keep: 1, nested: [{ ok: true }] });
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
  });

  test("never lets a polluted query name through", () => {
    const client = new OrchidClient();
    const query = hostile<Record<string, string>>('{"__proto__":"x"}');
    expect(() => client.buildUrl("/x", {}, query)).toThrow("Invalid query parameter name");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom headers before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nX-Injected: 1" } });
    await expect(client.networkWatchersListAll({ subscriptionId: "subid" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in the auth credential and never echoes it", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const secret = "supersecrettoken";
    const client = new OrchidClient({ fetch, auth: () => `${secret}\r\nX-Injected: 1` });
    const error = await client.networkWatchersListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("Invalid CRLF sequence");
    expect((error as Error).message).not.toContain(secret);
    expect(calls).toHaveLength(0);
  });

  test("rejects invalid header names", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "Bad Header": "x" } });
    await expect(client.networkWatchersListAll({ subscriptionId: "subid" })).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: payload denial of service", () => {
  test("bounds nesting depth without recursing", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 20000; i += 1) {
      deep = { child: deep };
    }
    expect(inspectJson(deep)).toBe("Payload nesting exceeds the maximum depth");
    let ok: unknown = "leaf";
    for (let i = 0; i < MAX_DEPTH - 1; i += 1) {
      ok = { child: ok };
    }
    expect(inspectJson(ok)).toBeNull();
  });

  test("rejects oversized strings, entry counts and exotic objects", () => {
    expect(inspectJson({ value: "x".repeat(9000) })).toBe("Payload string exceeds the maximum length");
    const wide: Record<string, number> = {};
    for (let i = 0; i < 300; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(inspectJson(wide)).toBe("Payload exceeds the maximum number of entries");
    expect(inspectJson(new Date(0))).toBe("Unsupported payload object");
    expect(inspectJson({ value: 10n })).toBe("Unsupported payload value");
  });

  test("MCP schema rejects a 100k-character path parameter quickly", () => {
    const entry = tool("network_watchers_get");
    const started = Date.now();
    const parsed = entry.inputSchema.safeParse({ ...WATCHER, subscriptionId: "a".repeat(100_000) });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("MCP schema rejects an absurd API version and unknown keys", () => {
    const entry = tool("network_watchers_get");
    expect(entry.inputSchema.safeParse({ ...WATCHER, apiVersion: "2019-04-01\r\nX: 1" }).success).toBe(false);
    expect(entry.inputSchema.safeParse({ ...WATCHER, extra: "x".repeat(1_000_000) }).success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts bearer credentials from error messages", () => {
    expect(redactSecrets("Authorization: Bearer abcdef123456 rejected")).not.toContain("abcdef123456");
    expect(redactSecrets("token=abcdef123456 rejected")).toBe("token [redacted] rejected");
  });

  test("does not leak the token when the transport fails", async () => {
    const secret = "tok_live_123456789";
    const failing: FetchLike = () => Promise.reject(new Error(`connect failed with Bearer ${secret}`));
    const client = new OrchidClient({ fetch: failing, auth: () => secret, maxRetries: 0 });
    const error = await client.networkWatchersGet(WATCHER).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(secret);
    expect((error as Error).message).toContain("[redacted]");
  });

  test("concurrent calls share a single in-flight token refresh", async () => {
    let issued = 0;
    let refresh: Promise<string> | null = null;
    const auth = (): Promise<string> => {
      if (refresh === null) {
        refresh = Promise.resolve(`token-${++issued}`);
      }
      return refresh;
    };
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, auth });
    await Promise.all([1, 2, 3, 4, 5].map(() => client.networkWatchersListAll({ subscriptionId: "subid" })));
    expect(issued).toBe(1);
    expect(calls).toHaveLength(5);
    expect(new Set(calls.map((call) => call.headers.get("Authorization"))).size).toBe(1);
  });
});

describe("redteam: MCP server surface", () => {
  test("unknown tool names are refused without reflection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("<script>alert(1)</script>", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool");
  });

  test("tool schemas are strict and expose safeParse for every endpoint", () => {
    const tools = createMcpTools(new OrchidClient());
    expect(tools).toHaveLength(31);
    for (const entry of tools) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.inputSchema.safeParse({ bogus: 1 }).success).toBe(false);
    }
  });
});
