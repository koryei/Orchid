import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkWatcherClient,
  createClient,
  sanitizeHeaderValue,
  sanitizeJson,
  type FetchLike,
} from "../src/client";
import { createMcpServer, isSafeSegment, sanitizeInput } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-network";
const WATCHER = "watcher-eastus";
const CAPTURE = "capture-1";
const SECRET_TOKEN = "eyJhbGciOiJIUzI1NiJ9.hostile-secret-token.signature";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(response: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Build hostile input without a suppressed type error. */
function hostile(text: string): Record<string, unknown> {
  return JSON.parse(text) as unknown as Record<string, unknown>;
}

describe("red-team: SSRF and origin override", () => {
  test("absolute path cannot override the configured host", () => {
    const client = new NetworkWatcherClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//evil.test/steal");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname).toBe("//evil.test/steal");
  });

  test("credentials, non-http protocols and hostile base URLs are refused", () => {
    const withCredentials = new NetworkWatcherClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => withCredentials.buildUrl("/providers")).toThrow("Credentials in base URL are not allowed");
    const javascript = new NetworkWatcherClient({ baseUrl: "javascript:alert(1)" });
    expect(() => javascript.buildUrl("/providers")).toThrow("Unsupported protocol");
    const fileScheme = new NetworkWatcherClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileScheme.buildUrl("/providers")).toThrow("Unsupported protocol");
  });

  test("hostile query keys and CRLF query values are refused", () => {
    const client = new NetworkWatcherClient({});
    expect(() => client.buildUrl("/providers", { "api-version=1&x": "y" })).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/providers", { "api-version": "1\r\nHost: evil.test" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("red-team: path traversal", () => {
  test("dot, encoded dot-dot and encoded slash segments are rejected", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, "%2e%2e")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, "..%2f..%2fadmin")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, "a/b")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, "a%5Cb")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, "bad%zz")).rejects.toThrow(
      "Malformed path parameter"
    );
    await expect(client.getPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, "")).rejects.toThrow(
      "Missing path parameter: packetCaptureName"
    );
  });

  test("the MCP schema refuses traversal in path parameters", () => {
    expect(isSafeSegment("watcher-eastus")).toBe(true);
    expect(isSafeSegment("..")).toBe(false);
    expect(isSafeSegment("%2e%2e")).toBe(false);
    expect(isSafeSegment("a/b")).toBe(false);
    expect(isSafeSegment("a\\b")).toBe(false);
    expect(isSafeSegment("a\r\nb")).toBe(false);
  });
});

describe("red-team: prototype pollution", () => {
  test("sanitizeJson drops __proto__ and constructor.prototype keys", () => {
    const polluted = sanitizeJson(
      JSON.parse('{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"ok":1}')
    ) as Record<string, unknown>;
    expect(Object.keys(polluted).sort()).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(polluted)).toBeNull();
  });

  test("request bodies are sent without pollution keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WATCHER }));
    const client = createClient({ fetch });
    const body = hostile('{"name":"w1","__proto__":{"isAdmin":true}}');
    await client.createOrUpdateNetworkWatcher(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      WATCHER,
      body as unknown as { name: string }
    );
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent.name).toBe("w1");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
  });

  test("the MCP dispatcher refuses pollution keys before schema validation", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool(
      "network_watchers_get",
      hostile(
        `{"subscriptionId":"${SUBSCRIPTION}","resourceGroupName":"${RESOURCE_GROUP}","networkWatcherName":"${WATCHER}","__proto__":{"isAdmin":true}}`
      )
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unsafe input key: __proto__");
    expect(() => sanitizeInput(hostile('{"constructor":{"prototype":{"x":1}}}'))).toThrow(
      "Unsafe input key: constructor"
    );
  });
});

describe("red-team: CRLF and header injection", () => {
  test("auth and custom headers can never smuggle a second header line", async () => {
    expect(() => sanitizeHeaderValue("token\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("token\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a".repeat(9_000))).toThrow("Header value too long");

    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch, token: "ok-token\r\nX-Evil: 1" });
    await expect(client.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence");

    const headerClient = createClient({ fetch, headers: { "X-Custom": "value\r\nX-Evil: 1" } });
    await expect(headerClient.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence");

    const nameClient = createClient({ fetch, headers: { "X-Bad\r\nName": "value" } });
    await expect(nameClient.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow("Invalid header name");
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("oversized MCP text is refused by the bounded Zod schemas", () => {
    const tool = createMcpServer(createClient({})).tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: "a".repeat(5_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION }).success).toBe(true);
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ subscriptionId: `sub-${"9".repeat(1_000)}-`.repeat(4) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested input is refused without exhausting the stack", async () => {
    const server = createMcpServer(createClient({}));
    let nested: unknown = "leaf";
    for (let depth = 0; depth < 500; depth += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("network_watchers_get", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input payload nested too deeply");
  });

  test("deeply nested and oversized HTTP responses are refused", async () => {
    const deepJson = `${"[".repeat(60)}${"]".repeat(60)}`;
    const deep = new NetworkWatcherClient({
      fetch: mockFetch(() => new Response(deepJson, { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(deep.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow("Response payload nested too deeply");

    const wide = new NetworkWatcherClient({
      fetch: mockFetch(() => json({ value: Array.from({ length: 25_000 }, () => 1) })).fetch,
      maxRetries: 0,
    });
    await expect(wide.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow("Response payload too large");
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const failing = createClient({
      fetch: mockFetch(() => json({ message: `rejected ${SECRET_TOKEN}` }, 401)).fetch,
      token: SECRET_TOKEN,
      maxRetries: 0,
    });
    const error = await failing.listAllNetworkWatchers(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET_TOKEN);

    const networkError = createClient({
      fetch: async () => {
        throw new Error(`socket closed while sending ${SECRET_TOKEN}`);
      },
      token: SECRET_TOKEN,
      maxRetries: 0,
    });
    const thrown = await networkError.listAllNetworkWatchers(SUBSCRIPTION).catch((err: unknown) => err);
    expect(String((thrown as Error).message)).not.toContain(SECRET_TOKEN);
    expect(String((thrown as Error).message)).toContain("[REDACTED]");

    const server = createMcpServer(
      createClient({
        fetch: mockFetch(() => json({ message: `bad token ${SECRET_TOKEN}` }, 401)).fetch,
        token: SECRET_TOKEN,
        maxRetries: 0,
      }),
      SECRET_TOKEN
    );
    const toolResult = await server.callTool("network_watchers_list_all", { subscriptionId: SUBSCRIPTION });
    expect(toolResult.isError).toBe(true);
    expect(toolResult.content[0]?.text).not.toContain(SECRET_TOKEN);
  });

  test("cleared tokens are never sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, token: "to-be-cleared" });
    client.clearToken();
    await client.listAllNetworkWatchers(SUBSCRIPTION);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("concurrent refresh calls collapse into a single in-flight exchange", async () => {
    let exchanges = 0;
    const client = createClient({});
    const provider = async (): Promise<string> => {
      exchanges += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-token-${exchanges}`;
    };
    const tokens = await Promise.all([
      client.refreshToken(provider),
      client.refreshToken(provider),
      client.refreshToken(provider),
      client.refreshToken(provider),
    ]);
    expect(exchanges).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("fresh-token-1");

    const second = await client.refreshToken(provider);
    expect(exchanges).toBe(2);
    expect(second).toBe("fresh-token-2");
  });
});
