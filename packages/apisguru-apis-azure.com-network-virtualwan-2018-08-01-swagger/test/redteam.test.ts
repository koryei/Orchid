import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { assertPathParam, parseBoundedJson, pinOrigin, redact } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "sub-1";
const RG = "rg1";

describe("redteam: SSRF and origin override", () => {
  test("rejects a non-http base URL scheme", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" })).toThrow();
  });

  test("rejects credential smuggling in a base URL", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test" })).toThrow(
      "URL credentials rejected"
    );
  });

  test("keeps every request on the configured origin even when a path is absolute", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("https://attacker.test/steal");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(pinOrigin("https://a.test", "https://a.test/x")).toBe("https://a.test/x");
  });
});

describe("redteam: path traversal", () => {
  const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });

  test("rejects raw dot-dot segments", () => {
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "../../admin" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => assertPathParam("id", "..")).toThrow("traversal segment");
  });

  test("rejects percent-encoded traversal and encoded slashes", () => {
    for (const payload of ["%2e%2e%2fadmin", "a%2Fb", "a%5Cb", "%00", "a%2e%2e"]) {
      expect(() => assertPathParam("id", payload)).toThrow("Invalid path parameter");
    }
  });

  test("rejects CRLF and query smuggling inside path parameters", () => {
    expect(() => assertPathParam("id", "a\r\nX-Injected: 1")).toThrow("control character");
    expect(() => assertPathParam("id", "a?b=c")).toThrow("forbidden character");
    expect(() => assertPathParam("id", "a#frag")).toThrow("forbidden character");
  });

  test("a legitimate resource name still expands", () => {
    expect(client.expandPath("/x/{name}", { name: "hub-01_east" })).toBe("/x/hub-01_east");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ in a request body before it is serialised", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"__proto__":{"polluted":true}}');
    await expect(
      client.vpnSitesCreateOrUpdate(
        { subscriptionId: SUB, resourceGroupName: RG, vpnSiteName: "s1" },
        body
      )
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
  });

  test("rejects constructor.prototype nesting and dangerous query keys", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    await expect(
      client.virtualHubsCreateOrUpdate(
        { subscriptionId: SUB, resourceGroupName: RG, virtualHubName: "h1" },
        body
      )
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(() =>
      client.buildUrl("/subscriptions/sub-1", JSON.parse('{"__proto__":"x"}'))
    ).toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schema refuses a polluting payload", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const hostile = JSON.parse('{"subscriptionId":"sub-1","resourceGroupName":"rg1","vpnSiteName":"s1","body":{"__proto__":{"x":1}}}');
    const result = await server.callTool("vpn_sites_create_or_update", hostile);
    expect(result.isError).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in a custom header value", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nSet-Cookie: evil=1" } });
    await expect(client.vpnSitesList({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF in the bearer token and bad header names", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, token: "abc\r\nX-Evil: 1" });
    await expect(client.vpnSitesList({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
    const badName = new OrchidClient({ fetch, headers: { "Bad Header": "ok" } });
    await expect(badName.vpnSitesList({ subscriptionId: SUB })).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: bounded parsing and ReDoS", () => {
  test("rejects deeply nested JSON instead of recursing without bound", () => {
    const deep = "[".repeat(500) + "]".repeat(500);
    expect(() => parseBoundedJson(deep)).toThrow("JSON nesting too deep");
  });

  test("rejects oversized payloads", () => {
    const huge = `{"a":"${"x".repeat(4 * 1024 * 1024 + 1)}"}`;
    expect(() => parseBoundedJson(huge)).toThrow("JSON payload too large");
  });

  test("long hostile path parameters are rejected in linear time", () => {
    const started = Date.now();
    expect(() => assertPathParam("id", "a.".repeat(400))).toThrow("bad length");
    expect(() => assertPathParam("id", `${"a/".repeat(200)}`)).toThrow("forbidden character");
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and refresh race", () => {
  test("error messages never contain the bearer token", async () => {
    const secret = "super-secret-token";
    const { fetch } = mockFetch(() => json({ code: 500, message: `leak ${secret}` }, 500));
    const client = new OrchidClient({ fetch, token: secret, maxRetries: 0 });
    const error = await client.vpnSitesList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("HTTP 500");
    }
    expect(redact(`token=${secret}`, secret)).toBe("token=[REDACTED]");
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "rotated-token";
      },
    });
    await Promise.all([
      client.vpnSitesList({ subscriptionId: SUB }),
      client.vpnSitesList({ subscriptionId: SUB }),
      client.vpnSitesList({ subscriptionId: SUB }),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer rotated-token")).toBe(true);
  });

  test("a 401 drops the cached token so the next call refreshes once", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json({ value: [] })
    );
    const client = createClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.vpnSitesList({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    await expect(client.vpnSitesList({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(refreshes).toBe(2);
  });

  test("an MCP tool error result redacts a bearer token", async () => {
    const secret = "mcp-secret";
    const { fetch } = mockFetch(() => json({ message: `bad Bearer ${secret}` }, 500));
    const tools = createMcpTools(new OrchidClient({ fetch, token: secret, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "vpn_sites_list");
    if (!tool) {
      throw new Error("vpn_sites_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(secret);
  });
});
