import { describe, expect, test } from "bun:test";
import { NetworkWatcherClient, buildPath, sanitizePathParam } from "../src/client.js";
import { MCP_TOOLS, NetworkWatchersGetInput, findTool } from "../src/mcp.js";
import {
  MAX_PAYLOAD_DEPTH,
  TokenCache,
  assertSafeHeader,
  assertSafePathParam,
  assertSafePayload,
  assertSafeUrl,
  inspectPayload,
  redactSecrets,
} from "../src/security.js";
import { createHardenedClient, createHardenedTools, hardenToolInput } from "../src/hardened.js";

const WATCHER_SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg", networkWatcherName: "nw1" };
const WATCHER_PATH =
  "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/networkWatchers/nw1";
const AZURE_ORIGIN = "https://management.azure.com";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordingFetch(responses: Response[]): { fetch: typeof globalThis.fetch; urls: string[] } {
  const urls: string[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL): Promise<Response> => {
    urls.push(String(input));
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, urls };
}

function isPolluted(probe: string): boolean {
  const target = {} as Record<string, unknown>;
  return target[probe] !== undefined;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute path parameter cannot retarget the request origin", async () => {
    const mock = recordingFetch([jsonResponse({})]);
    const client = new NetworkWatcherClient({ fetch: mock.fetch });

    await client.getNetworkWatcher({ ...WATCHER_SCOPE, networkWatcherName: "//evil.example/x" });
    const issued = new URL(mock.urls[0] ?? "");
    expect(issued.origin).toBe(AZURE_ORIGIN);
    expect(issued.host).toBe("management.azure.com");
  });

  test("base URL carrying credentials is refused", () => {
    const url = new URL("https://user:pw@management.azure.com");
    expect(() => assertSafeUrl(url, url.origin)).toThrow("Credentials are not allowed");
  });

  test("cross-origin override through a file: base URL is refused", async () => {
    const mock = recordingFetch([jsonResponse({})]);
    const client = new NetworkWatcherClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAllNetworkWatchers({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.urls.length).toBe(0);
  });
});

describe("redteam: path traversal", () => {
  test("encoded traversal sequences are refused before encoding", () => {
    for (const payload of ["..%2f..%2fetc", "%2e%2e/secret", "a%2Eb", "..\\windows", "a\u0000b"]) {
      expect(() => sanitizePathParam(payload)).toThrow("Unsafe path parameter");
    }
  });

  test("traversal in a template parameter never escapes the resource path", () => {
    expect(() =>
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "../../../providers/Microsoft.Authorization",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("oversized path parameter is refused by the hardened guard", () => {
    expect(() => assertSafePathParam("a".repeat(600))).toThrow("Unsafe path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ key in a JSON payload is refused", async () => {
    const mock = recordingFetch([jsonResponse({})]);
    const client = createHardenedClient({ fetch: mock.fetch });
    const body = JSON.parse('{"__proto__":{"polluted":true}}');

    await expect(client.createOrUpdateNetworkWatcher({ ...WATCHER_SCOPE, body })).rejects.toThrow(
      "Unsafe object key: __proto__"
    );
    expect(mock.urls.length).toBe(0);
    expect(isPolluted("polluted")).toBe(false);
  });

  test("constructor.prototype chain is refused", () => {
    const payload = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":1}}}}');
    expect(() => assertSafePayload(payload)).toThrow("Unsafe object key: constructor");
  });

  test("MCP tool input with a pollution key never reaches the handler", () => {
    const tool = findTool("network_watchers_get");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(NetworkWatchersGetInput.safeParse({ ...WATCHER_SCOPE, unexpected: true }).success).toBe(false);
    const polluted = JSON.parse(
      '{"subscriptionId":"sub-1","resourceGroupName":"rg","networkWatcherName":"nw1","__proto__":{"polluted":1}}'
    );
    expect(hardenToolInput(tool, polluted).success).toBe(false);
    expect(isPolluted("polluted")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused", () => {
    expect(() => assertSafeHeader("x-test", "a\r\nSet-Cookie: evil=1")).toThrow("Invalid CRLF sequence");
    expect(() => assertSafeHeader("x-test", "a\nb")).toThrow("Invalid CRLF sequence");
  });

  test("invalid header names are refused", () => {
    expect(() => assertSafeHeader("x test: injected", "v")).toThrow("Invalid header name");
  });

  test("CRLF in a configured header aborts the request", async () => {
    const mock = recordingFetch([jsonResponse({})]);
    const client = new NetworkWatcherClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAllNetworkWatchers({ subscriptionId: "sub-1" })).rejects.toThrow("Invalid CRLF");
    expect(mock.urls.length).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested payload is refused with a depth error", () => {
    let payload: unknown = "leaf";
    for (let index = 0; index < MAX_PAYLOAD_DEPTH + 5; index++) {
      payload = { nested: payload };
    }
    expect(() => assertSafePayload(payload)).toThrow(`Payload nesting exceeds ${MAX_PAYLOAD_DEPTH} levels`);
  });

  test("pathologically long path parameter is handled in bounded time", () => {
    const started = Date.now();
    const hostile = `${"a".repeat(400)}${"../".repeat(20_000)}`;
    expect(() => sanitizePathParam(hostile)).toThrow("Unsafe path parameter");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP schema rejects an oversized input in bounded time", () => {
    const started = Date.now();
    const huge = { ...WATCHER_SCOPE, networkWatcherName: "a".repeat(200_000) };
    const parsed = NetworkWatchersGetInput.safeParse(huge);
    const verdict = parsed.success ? inspectPayload(parsed.data) : "schema rejected";
    expect(verdict).toBe("Payload string exceeds the maximum length");
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: auth token leakage and refresh race", () => {
  test("error messages redact bearer tokens", async () => {
    const token =
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const failing = async (): Promise<Response> => jsonResponse({ error: `invalid token ${token}` }, 401);
    const client = createHardenedClient({ fetch: failing as unknown as typeof globalThis.fetch });

    const error = await client
      .listAllNetworkWatchers({ subscriptionId: "sub-1" })
      .catch((caught: unknown) => caught);
    const message = error instanceof Error ? error.message : String(error);
    expect(message.includes(token)).toBe(false);
  });

  test("redactSecrets scrubs bearer, api key and token assignments", () => {
    const raw = "Authorization: Bearer sk-live-abcdef123456 api_key=supersecret access_token=abc123";
    const safe = redactSecrets(raw);
    expect(safe.includes("sk-live-abcdef123456")).toBe(false);
    expect(safe.includes("supersecret")).toBe(false);
    expect(safe.includes("abc123")).toBe(false);
  });

  test("concurrent refreshes collapse into a single token request", async () => {
    let calls = 0;
    const cache = new TokenCache({
      fetchToken: async (): Promise<string> => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${calls}`;
      },
    });

    const tokens = await Promise.all([cache.get(), cache.get(), cache.get(), cache.get()]);
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(cache.refreshesPerformed).toBe(1);

    cache.invalidate();
    expect(await cache.get()).toBe("token-2");
    expect(cache.refreshesPerformed).toBe(2);
  });

  test("hardened client shares one refresh across parallel auth headers", async () => {
    let calls = 0;
    const client = createHardenedClient({
      authToken: async (): Promise<string> => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "shared-token";
      },
    });

    const headers = await Promise.all([client.authHeader(), client.authHeader(), client.authHeader()]);
    expect(calls).toBe(1);
    expect(headers[0]?.["Authorization"]).toBe("Bearer shared-token");
    expect(client.tokenRefreshes).toBe(1);
  });

  test("a CRLF bearing token is refused instead of being sent", async () => {
    const client = createHardenedClient({ authToken: async () => "abc\r\nX-Injected: 1" });
    await expect(client.authHeader()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: hardened MCP tools", () => {
  test("hardened tool list mirrors MCP_TOOLS and forwards valid input", async () => {
    const mock = recordingFetch([jsonResponse({ name: "nw1" })]);
    const tools = createHardenedTools({ fetch: mock.fetch });
    expect(tools.length).toBe(MCP_TOOLS.length);

    const tool = tools.find((candidate) => candidate.name === "network_watchers_get");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(await tool.handler(WATCHER_SCOPE)).toEqual({ name: "nw1" });
    expect(new URL(mock.urls[0] ?? "").pathname).toBe(WATCHER_PATH);
  });

  test("hardened tool refuses a traversing path parameter", async () => {
    const mock = recordingFetch([jsonResponse({})]);
    const tools = createHardenedTools({ fetch: mock.fetch });
    const tool = tools.find((candidate) => candidate.name === "network_watchers_get");
    expect(tool).toBeDefined();
    if (!tool) return;

    await expect(tool.handler({ ...WATCHER_SCOPE, networkWatcherName: "../../secret" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(mock.urls.length).toBe(0);
  });
});
