import { describe, expect, test } from "bun:test";
import { type ClientOptions, type FetchLike, type PathParams } from "../src/client";
import { HardenedClient, createHardenedClient } from "../src/hardened";
import { createHardenedMcpServer, createHardenedMcpTools } from "../src/mcp-guard";
import {
  assertSafeStructure,
  encodePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/security";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "rg-redteam";
const DEVICE = "redteamdevice";
const DEVICES = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`;
const OPERATIONS = "/providers/Microsoft.DataBoxEdge/operations";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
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

function hardened(fetch: FetchLike, extra: Partial<ClientOptions> = {}): HardenedClient {
  return new HardenedClient({
    fetch,
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: GROUP,
    baseDelayMs: 1,
    ...extra,
  });
}

/** Build a hostile value without a suppression directive. */
function hostile<T>(raw: string): T {
  return JSON.parse(raw) as unknown as T;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative paths cannot redirect the request to another host", async () => {
    const { fetch, calls } = recordFetch(() => json({ value: [] }));
    const client = hardened(fetch);
    await expect(client.send("GET", "//attacker.test/steal", {})).rejects.toThrow(
      "Protocol-relative path rejected (SSRF blocked)"
    );
    expect(calls).toHaveLength(0);
  });

  test("base URLs embedding credentials are refused", () => {
    expect(() => new HardenedClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new HardenedClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
  });

  test("backslash path separators are rejected before URL normalisation", () => {
    const client = hardened(recordFetch(() => json({})).fetch);
    expect(() => client.buildUrl("/providers\\@attacker.test/operations")).toThrow(
      "Protocol-relative path rejected (SSRF blocked)"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot-segment path parameters are refused", () => {
    const client = hardened(recordFetch(() => json({})).fetch);
    expect(() => client.resolvePath(`${DEVICES}/{deviceName}`, { deviceName: ".." })).toThrow(
      "Invalid path parameter: deviceName"
    );
    expect(() => client.resolvePath(`${DEVICES}/{deviceName}`, { deviceName: "." })).toThrow(
      "Invalid path parameter: deviceName"
    );
  });

  test("encoded traversal stays inside a single encoded segment", async () => {
    const { fetch, calls } = recordFetch(() => json({ name: DEVICE, location: "westus" }));
    await hardened(fetch).devicesGet({ deviceName: "..%2f..%2fadmin" });
    const pathname = calls[0]?.url.pathname ?? "";
    expect(pathname.startsWith(`${DEVICES}/`)).toBe(true);
    expect(pathname.slice(DEVICES.length + 1)).toBe("..%252f..%252fadmin");
    expect(pathname.split("/")).toHaveLength(DEVICES.split("/").length + 1);
  });

  test("inherited path parameters are ignored instead of trusted", () => {
    const params = Object.create({ deviceName: "inherited" }) as PathParams;
    const client = hardened(recordFetch(() => json({})).fetch);
    expect(() => client.resolvePath(`${DEVICES}/{deviceName}`, params)).toThrow(
      "Missing required path parameter: deviceName"
    );
    expect(encodePathSegment("deviceName", "a/b")).toBe("a%2Fb");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a request body is refused before serialisation", async () => {
    const { fetch, calls } = recordFetch(() => json({ location: "westus" }));
    const body = hostile<Record<string, unknown>>(
      '{"location":"westus","__proto__":{"polluted":true}}'
    );
    const params = { deviceName: DEVICE, body } as unknown as PathParams;
    await expect(hardened(fetch).send("PUT", `${DEVICES}/{deviceName}`, params)).rejects.toThrow(
      "Forbidden object key in payload: __proto__"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype nesting is refused at any depth", () => {
    const payload = hostile<Record<string, unknown>>(
      '{"a":[{"constructor":{"prototype":{"isAdmin":true}}}]}'
    );
    expect(() => assertSafeStructure(payload)).toThrow("Forbidden object key in payload: constructor");
    expect(() => assertSafeStructure({ ok: true })).not.toThrow();
  });

  test("MCP schema rejects polluting keys and never mutates Object.prototype", async () => {
    const server = createHardenedMcpServer(hardened(recordFetch(() => json({})).fetch));
    const result = await server.callTool(
      "devices_create_or_update",
      hostile<Record<string, unknown>>(
        '{"deviceName":"d1","body":{"location":"westus","__proto__":{"x":1}}}'
      )
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden object key");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in custom header values and bearer tokens is refused", () => {
    const { fetch, calls } = recordFetch(() => json({ value: [] }));
    expect(() => new HardenedClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new HardenedClient({ fetch, bearerToken: "tok\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("invalid header names and restricted headers are refused", () => {
    const fetch = recordFetch(() => json({})).fetch;
    expect(() => new HardenedClient({ fetch, headers: { "Bad Header": "v" } })).toThrow(
      "Invalid header name"
    );
    expect(() => new HardenedClient({ fetch, headers: { Host: "attacker.test" } })).toThrow(
      "Restricted header name: Host"
    );
    expect(sanitizeHeaderName("X-Trace")).toBe("X-Trace");
    expect(() => sanitizeHeaderValue("ok\u0000bad")).toThrow(
      "Invalid control character in header value"
    );
  });
});

describe("redteam: ReDoS and payload exhaustion", () => {
  test("oversized strings and deep nesting are refused", () => {
    expect(() => assertSafeStructure({ value: "a".repeat(9000) })).toThrow(
      "Payload string exceeds maximum length"
    );
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeStructure(deep)).toThrow("Payload exceeds maximum nesting depth");
  });

  test("MCP schema rejects oversized payloads in linear time", async () => {
    const server = createHardenedMcpServer(hardened(recordFetch(() => json({})).fetch));
    const started = performance.now();
    const result = await server.callTool("devices_get", { deviceName: "a".repeat(9000) });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe("redteam: MCP dispatch hardening", () => {
  test("every hardened tool schema rejects pollution", () => {
    const { fetch, calls } = recordFetch(() => json({ value: [] }));
    const tools = createHardenedMcpTools(hardened(fetch));
    expect(tools.length).toBeGreaterThan(0);
    for (const entry of tools) {
      const poisoned = hostile<Record<string, unknown>>('{"__proto__":{"polluted":true}}');
      expect(entry.inputSchema.safeParse(poisoned).success).toBe(false);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("hardened factory returns a client that still performs requests", async () => {
    const { fetch, calls } = recordFetch(() => json({ value: [] }));
    const client = createHardenedClient({ fetch });
    await expect(client.send("GET", OPERATIONS, {})).resolves.toEqual({ value: [] });
    expect(calls[0]?.url.pathname).toBe(OPERATIONS);
  });
});
