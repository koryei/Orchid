import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotHubClient,
  createClient,
  type FetchLike,
  type IotHubDescription,
  type IotHubDescriptionListResult,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { LIMITS, assertSafeJson, redactSecrets, sanitizeHeaderName, sanitizeHeaderValue } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

const HUB: IotHubDescription = {
  location: "westus",
  name: "hub-1",
  resourcegroup: "rg-1",
  sku: { capacity: 1, name: "S1" },
  subscriptionid: "sub-1",
};

const HUB_LIST: IotHubDescriptionListResult = { value: [HUB] };
const HUB_PARAMS = { resourceGroupName: "rg-1", resourceName: "hub-1" };

describe("redteam: SSRF and origin override", () => {
  test("scheme-relative path input cannot escape the configured origin", () => {
    const client = new IotHubClient({ baseUrl: "https://management.azure.com", subscriptionId: "sub-1" });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Invalid request path");
    expect(() => client.buildUrl("\\\\evil.example\\steal")).toThrow("Invalid request path");
  });

  test("non-http base URLs and embedded credentials are refused", () => {
    const fileClient = new IotHubClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const gopherClient = new IotHubClient({ baseUrl: "gopher://internal:70" });
    expect(() => gopherClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() => new IotHubClient({ baseUrl: "https://user:secret@management.azure.com" })).toThrow(
      "Credentials in the base URL are not allowed"
    );
  });

  test("host-override query keys are carried as inert parameters, not a new origin", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const url = client.buildUrl("/subscriptions/sub-1/providers/Microsoft.Devices/IotHubs", {
      "api-version": "2016-02-03",
      host: "evil.example",
      "@": "evil.example",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    await client.listBySubscription();
    expect(new URL(calls[0]?.url ?? "").host).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded and double-encoded traversal is refused in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const payloads = ["../secrets", "..%2fsecrets", "%2e%2e%2fsecrets", "%252e%252e%252fsecrets", "a/../../b"];
    for (const payload of payloads) {
      const error = await client.get({ resourceGroupName: payload, resourceName: "hub-1" }).catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect(String(error)).toContain("path traversal rejected");
    }
    expect(calls).toHaveLength(0);
  });

  test("encoded slashes stay inside a single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    await client.get({ resourceGroupName: "rg-1", resourceName: "hub/extra" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/IotHubs/hub%2Fextra")).toBe(true);
    expect(pathname.split("/").filter((part) => part === "extra")).toHaveLength(0);
  });

  test("CRLF and over-long segments are refused", async () => {
    const client = createClient({ fetch: mockFetch(() => json(HUB)).fetch, subscriptionId: "sub-1" });
    await expect(client.get({ resourceGroupName: "rg\r\nX: 1", resourceName: "hub-1" })).rejects.toThrow(
      "control characters"
    );
    await expect(client.get({ resourceGroupName: "r".repeat(LIMITS.pathSegmentLength + 1), resourceName: "h" })).rejects.toThrow(
      "value too long"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in a JSON body are refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const polluted: unknown = JSON.parse('{"location":"westus","resourcegroup":"rg","subscriptionid":"s","sku":{},"__proto__":{"polluted":true}}');
    const error = await client
      .createOrUpdate(polluted as IotHubDescription, HUB_PARAMS)
      .catch((err: unknown) => err);
    expect(String(error)).toContain("Unsafe object key rejected: __proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("constructor.prototype chains and unsafe header names are refused", async () => {
    const { fetch } = mockFetch(() => json(HUB));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const chained: unknown = JSON.parse('{"Name":"hub","constructor":{"prototype":{"x":1}}}');
    await expect(client.checkNameAvailability(chained as { Name: string })).rejects.toThrow("Unsafe object key");
    const pollutedHeaders: Record<string, string> = JSON.parse('{"__proto__":"1"}');
    expect(() => new IotHubClient({ headers: pollutedHeaders })).toThrow("Unsafe object key");
    expect(() => sanitizeHeaderName("X-Bad Name")).toThrow("Invalid header name");
  });

  test("MCP schemas reject polluted payloads and report an error result", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json(HUB)).fetch, subscriptionId: "sub-1" }));
    const polluted: unknown = JSON.parse('{"resourceGroupName":"rg-1","resourceName":"hub-1","__proto__":{"admin":true}}');
    const result = await server.callTool("iot_hub_resource_get", polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key");
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CRLF, NUL or wrong types are refused", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid control character");
    expect(() => sanitizeHeaderValue("x".repeat(LIMITS.headerLength + 1))).toThrow("too long");
    expect(() => sanitizeHeaderValue(42 as unknown as string)).toThrow("expected a string");
  });

  test("injected access tokens never reach the request headers", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const client = new IotHubClient({ fetch, subscriptionId: "sub-1", accessToken: "safe\r\nX-Injected: yes" });
    await expect(client.listBySubscription()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("custom headers are validated at construction time", () => {
    expect(() => new IotHubClient({ headers: { "X-Trace": "ok\r\nX-Evil: 1" } })).toThrow("Invalid CRLF sequence");
    const client = new IotHubClient({ headers: { "X-Trace": "ok" } });
    expect(client.baseUrl).toBe("https://management.azure.com");
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("deeply nested payloads are refused by the JSON guard", () => {
    let nested: unknown = "leaf";
    for (let depth = 0; depth < LIMITS.jsonDepth + 5; depth += 1) {
      nested = { child: nested };
    }
    expect(() => assertSafeJson(nested)).toThrow("nesting too deep");
  });

  test("oversized strings, arrays and node counts are refused promptly", () => {
    expect(() => assertSafeJson("x".repeat(LIMITS.stringLength + 1))).toThrow("string too long");
    expect(() => assertSafeJson(new Array<number>(LIMITS.arrayLength + 1).fill(1))).toThrow("array too long");
    const wide: Record<string, number> = {};
    for (let i = 0; i < LIMITS.jsonNodes + 10; i += 1) {
      wide[`k${i}`] = i;
    }
    const started = Date.now();
    expect(() => assertSafeJson(wide)).toThrow("payload too large");
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("MCP identifier schemas reject over-long and control-character input", () => {
    const tools = createMcpTools(createClient({ subscriptionId: "sub-1" }));
    const getTool = tools.find((tool) => tool.name === "iot_hub_resource_get");
    if (!getTool) {
      throw new Error("tool missing");
    }
    expect(getTool.inputSchema.safeParse({ resourceGroupName: "r".repeat(300), resourceName: "h" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ resourceGroupName: "rg", resourceName: "h\r\nX: 1" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ resourceGroupName: "rg", resourceName: "hub" }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages redact bearer tokens", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ Message: `bad token ${secret}` }, 401));
    const client = new IotHubClient({ fetch, subscriptionId: "sub-1", accessToken: secret, maxRetries: 0 });
    const error = await client.listBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String(error)).not.toContain(secret);
    expect(redactSecrets(`Authorization: Bearer ${secret}`, [secret])).toBe("Authorization: Bearer [REDACTED]");
    expect(redactSecrets(`Bearer ${secret}`)).toBe("Bearer [REDACTED]");
  });

  test("concurrent requests share a single token refresh", async () => {
    const { fetch } = mockFetch(() => json(HUB_LIST));
    let refreshes = 0;
    const client = new IotHubClient({
      fetch,
      subscriptionId: "sub-1",
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([client.listBySubscription(), client.listBySubscription(), client.listBySubscription()]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
  });

  test("a failing token provider surfaces an error without leaking the token", async () => {
    const { fetch } = mockFetch(() => json(HUB_LIST));
    const client = new IotHubClient({
      fetch,
      subscriptionId: "sub-1",
      tokenProvider: async () => {
        throw new Error("refresh failed for secret-refresh-token");
      },
    });
    const error = await client.listBySubscription().catch((err: unknown) => err);
    expect(String(error)).toContain("Token refresh failed");
    expect(String(error)).not.toContain("secret-refresh-token");
  });
});
