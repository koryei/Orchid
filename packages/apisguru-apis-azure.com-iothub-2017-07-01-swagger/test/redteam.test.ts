import { describe, expect, test } from "bun:test";
import { ApiError, IotHubClient, type FetchLike, type IotHubDescription } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface Recorded {
  url: string;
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
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const HUB_SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "hub" };
const HUB: IotHubDescription = { name: "hub", location: "westus", properties: { provisioningState: "Succeeded" } };

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute and scheme-relative request paths", () => {
    const client = new IotHubClient();
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/safe\\@evil.test")).toThrow("SSRF blocked");
  });

  test("rejects credentials smuggled into the base URL and pins the origin", () => {
    const client = new IotHubClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/providers/Microsoft.Devices/operations").hostname).toBe("management.azure.com");
    const hostile = new IotHubClient({ baseUrl: "https://user:secret@management.azure.com" });
    expect(() => hostile.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("Credentials are not allowed");
    const ftp = new IotHubClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => ftp.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("blocks dot segments, encoded dots and encoded slashes", () => {
    const client = new IotHubClient();
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "%2e%2e/admin" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "a%2Fb" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "a\\b" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "a/b" })).toThrow(
      "Path traversal blocked"
    );
  });

  test("blocks control characters and still encodes benign values", () => {
    const client = new IotHubClient();
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "sub\u0000id" })).toThrow(
      "Invalid control character"
    );
    expect(client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "sub id" })).toBe("/subscriptions/sub%20id");
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ and constructor.prototype from responses", async () => {
    const hostile = '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"name":"hub"}';
    const { fetch } = mockFetch(() => new Response(hostile, { status: 200 }));
    const client = new IotHubClient({ fetch });
    const result = await client.get(HUB_SCOPE);
    expect(result.name).toBe("hub");
    expect(Object.keys(result)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty("polluted")).toBe(false);
  });

  test("drops pollution keys from serialized request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = new IotHubClient({ fetch });
    const body = JSON.parse('{"location":"westus","__proto__":{"polluted":"yes"},"constructor":{"prototype":{"x":1}}}');
    await client.createOrUpdate({ ...HUB_SCOPE, body });
    const sent = calls[0]?.body ?? "{}";
    expect(sent).not.toContain("__proto__");
    expect(sent).not.toContain("prototype");
    expect(JSON.parse(sent)).toEqual({ location: "westus" });
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in auth tokens and custom header values", async () => {
    const { fetch } = mockFetch(() => json(HUB));
    const crlfAuth = new IotHubClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(crlfAuth.get(HUB_SCOPE)).rejects.toThrow("Invalid CRLF sequence");

    const crlfHeader = new IotHubClient({ fetch, headers: { "X-Trace": "value\nX-Injected: 1" } });
    await expect(crlfHeader.get(HUB_SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects header names that smuggle a second header", async () => {
    const { fetch } = mockFetch(() => json(HUB));
    const client = new IotHubClient({ fetch, headers: { "X-Bad Header": "value" } });
    await expect(client.get(HUB_SCOPE)).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("MCP schemas reject oversized identifiers in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "iot_hub_resource_get");
    if (!tool) {
      throw new Error("iot_hub_resource_get tool missing");
    }
    const started = Date.now();
    const huge = "a".repeat(200_000);
    const result = tool.inputSchema.safeParse({ ...HUB_SCOPE, resourceName: huge });
    expect(result.success).toBe(false);
    const nearMiss = tool.inputSchema.safeParse({ ...HUB_SCOPE, resourceName: `${"a".repeat(255)}!` });
    expect(nearMiss.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("rejects oversized response bodies", async () => {
    const { fetch } = mockFetch(() => new Response("x".repeat(200), { status: 200 }));
    const client = new IotHubClient({ fetch, maxResponseBytes: 16, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("maximum allowed size");
    }
  });

  test("rejects deeply nested JSON payloads instead of exhausting the stack", async () => {
    const deep = `${"[".repeat(200)}${"]".repeat(200)}`;
    const { fetch } = mockFetch(() => new Response(deep, { status: 200 }));
    const client = new IotHubClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("never echoes the bearer token in surfaced errors", async () => {
    const token = "super-secret-bearer-token";
    const { fetch } = mockFetch(() => json({ Code: "Unauthorized", Message: `token ${token} rejected` }, 401));
    const client = new IotHubClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client.get(HUB_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(token);
    }
  });

  test("concurrent requests share a single token refresh", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = new IotHubClient({ fetch, accessToken: provider });
    await Promise.all([client.get(HUB_SCOPE), client.get(HUB_SCOPE), client.get(HUB_SCOPE), client.get(HUB_SCOPE)]);
    expect(refreshes).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 invalidates the cached token and retries exactly once", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Code: "Unauthorized", Message: "expired" }, 401) : json(HUB)
    );
    const client = new IotHubClient({ fetch, accessToken: provider, maxRetries: 1 });
    const result = await client.get(HUB_SCOPE);
    expect(result).toEqual(HUB);
    expect(refreshes).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});
