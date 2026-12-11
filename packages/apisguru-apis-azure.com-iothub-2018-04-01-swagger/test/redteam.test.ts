import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  TokenProvider,
  isBoundedJson,
  redact,
  redactValue,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/security";

function mockFetch(handler: () => Response): { fetch: FetchLike; calls: number[] } {
  const calls: number[] = [];
  const fetchImpl: FetchLike = async () => {
    calls.push(calls.length + 1);
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const HUB = "IotHubResource_Get";
const HUB_PATH = { subscriptionId: "s", resourceGroupName: "rg", resourceName: "h" };

function tool(operationId: string) {
  const found = MCP_TOOLS.find((entry) => entry.operationId === operationId);
  if (found === undefined) {
    throw new Error(`tool ${operationId} missing`);
  }
  return found;
}

describe("red-team: SSRF and origin override", () => {
  test("protocol-relative and backslash paths cannot retarget the origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.test/collect")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/\\evil.test/collect")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("relative/path")).toThrow("Endpoint path must be absolute");
  });

  test("credentials embedded in the base URL are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("must not embed credentials");
  });

  test("a host-looking path parameter stays encoded inside the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const path = client.expandPath(client.endpoint(HUB).path, {
      subscriptionId: "https://evil.test/steal",
      resourceGroupName: "rg",
      resourceName: "hub",
    });
    const url = client.buildUrl(path);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname).not.toContain("evil.test/steal");
    expect(url.pathname).toContain("https%3A%2F%2Fevil.test%2Fsteal");
  });
});

describe("red-team: path traversal", () => {
  test("dot segments and encoded slashes are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, maxRetries: 0 });
    const vectors = ["..", ".", "..%2f..", "%2e%2e", ".%2e", "%2E%2E%2F", "%2f", "%5c"];
    for (const vector of vectors) {
      await expect(client.call(HUB, { path: { ...HUB_PATH, subscriptionId: vector } })).rejects.toThrow(
        "Unsafe path parameter: subscriptionId"
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("mixed traversal stays inside its single encoded segment", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const path = client.expandPath(client.endpoint(HUB).path, {
      subscriptionId: "a/../../b",
      resourceGroupName: "rg",
      resourceName: "hub",
    });
    const url = client.buildUrl(path);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toContain("a%2F..%2F..%2Fb");
    expect(url.pathname.split("/")).not.toContain("..");
  });

  test("control characters in a path parameter are rejected", () => {
    const client = new OrchidClient();
    expect(() =>
      client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "sub\r\nX: 1" })
    ).toThrow("Unsafe path parameter");
  });
});

describe("red-team: prototype pollution", () => {
  test("hostile __proto__ payloads are dropped instead of mutating Object.prototype", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"ok":1}');
    const clean = redactValue(hostile);
    expect(clean).toEqual({ ok: 1 });
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("MCP body schemas refuse prototype keys and excess nesting", () => {
    const verify = tool("Certificates_Verify");
    const path = { subscriptionId: "s", resourceGroupName: "rg", resourceName: "h", certificateName: "c" };
    const polluted = verify.inputSchema.safeParse({
      ...path,
      body: JSON.parse('{"__proto__":{"polluted":true}}'),
    });
    expect(polluted.success).toBe(false);
    let deep: unknown = "leaf";
    for (let index = 0; index < 200; index += 1) {
      deep = [deep];
    }
    expect(verify.inputSchema.safeParse({ ...path, body: { deep } }).success).toBe(false);
    expect(verify.inputSchema.safeParse({ ...path, body: { certificate: "leaf" } }).success).toBe(true);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("header names and values with CRLF are refused", async () => {
    expect(() => sanitizeHeaderName("X-Trace\r\nInjected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderValue("value\r\nInjected: 1")).toThrow("Invalid CRLF sequence");
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, headers: { "X-Trace": "a\nInjected: 1" }, maxRetries: 0 });
    await expect(client.call("Operations_List")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("If-Match and query names are sanitised", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, maxRetries: 0 });
    await expect(client.call("Operations_List", { ifMatch: "etag\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations", { "bad key": "1" })).toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and payload denial of service", () => {
  test("unbounded nesting is refused and the bounded walk stays linear", () => {
    let deep: unknown = "leaf";
    for (let index = 0; index < 20000; index += 1) {
      deep = { next: deep };
    }
    const started = Date.now();
    expect(isBoundedJson(deep)).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(isBoundedJson({ a: [1, "two", null, true] })).toBe(true);
    expect(isBoundedJson({ huge: "x".repeat(200000) })).toBe(false);
  });

  test("oversized api-version input is rejected without catastrophic backtracking", () => {
    const list = tool("Operations_List");
    const started = Date.now();
    const result = list.inputSchema.safeParse({ apiVersion: "1".repeat(50000) });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(list.inputSchema.safeParse({ apiVersion: "2018-04-01" }).success).toBe(true);
    expect(list.inputSchema.safeParse({ apiVersion: "2018-04-01\r\nX: 1" }).success).toBe(false);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("bearer tokens and SAS signatures are redacted from text and error bodies", async () => {
    expect(redact("Authorization: Bearer abc.def-123")).not.toContain("abc.def-123");
    expect(redact("SharedAccessSignature sr=x&sig=topsecret")).not.toContain("topsecret");
    const { fetch } = mockFetch(() =>
      json({ message: "denied", token: "Bearer leaked-token-42", sig: "sig=other-secret" }, 401)
    );
    const client = createClient({ fetch, maxRetries: 0 });
    const error = await client.call(HUB, { path: HUB_PATH }).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    const text = JSON.stringify(error);
    expect(text).not.toContain("leaked-token-42");
    expect(text).not.toContain("other-secret");
  });

  test("MCP tool errors never echo the token", async () => {
    const { fetch } = mockFetch(() => json({ message: "Bearer tool-secret-99" }, 403));
    const server = createMcpServer(createClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("iot_hub_resource_get", HUB_PATH);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("tool-secret-99");
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("concurrent refreshes collapse into a single token request", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 25 }, () => provider.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
    provider.invalidate();
    expect(await provider.get()).toBe("token-2");
    expect(refreshes).toBe(2);
  });
});
