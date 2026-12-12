import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type FetchLike,
  redactSecrets,
  redactText,
  sanitizePayload,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { MAX_MCP_INPUT_BYTES, assertSafeInput } from "../src/schemas";
import { CONNECTION, CONNECTION_NAME, RESOURCE_GROUP, SUB_ID, VPN_GATEWAY, VPN_GATEWAY_NAME } from "./fixtures";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/x";

function recordingFetch(body: unknown = VPN_GATEWAY, status = 200): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(new URL(input instanceof Request ? input.url : String(input)));
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, urls };
}

const VPN_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  virtualNetworkGatewayName: VPN_GATEWAY_NAME,
} as const;

const CONNECTION_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  virtualNetworkGatewayConnectionName: CONNECTION_NAME,
} as const;

describe("red-team: SSRF and origin override", () => {
  test("rejects host-injection attempts in path parameters and keeps the configured origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const payloads = ["evil.example.com/", "//evil.example.com", "https://evil.example.com", "a@evil.example.com", "#@evil.example.com"];
    for (const payload of payloads) {
      expect(() => client.buildUrl(SUBSCRIPTION_PATH, { subscriptionId: payload })).toThrow();
    }
    const url = client.buildUrl(SUBSCRIPTION_PATH, { subscriptionId: "subid" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });

  test("rejects userinfo smuggled into the base URL and non-http protocols", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@management.azure.com", subscriptionId: SUB_ID }).buildUrl("/x")
    ).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("never follows absolute URLs injected through query values", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/x", {}, { "api-version": "2019-04-01", next: "https://evil.example.com/steal" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("next")).toBe("https://evil.example.com/steal");
  });
});

describe("red-team: path traversal", () => {
  test("blocks dot-dot, encoded dots and encoded slashes in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const payloads = ["../admin", "..%2fadmin", "%2e%2e/admin", "a%2Fb", "a/b", "a\\b", "..\\admin", "a?b", "a#b"];
    for (const payload of payloads) {
      expect(() => client.buildUrl(SUBSCRIPTION_PATH, { subscriptionId: payload })).toThrow("Unsafe path parameter");
    }
  });

  test("rejects traversal payloads before any request is sent", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(
      client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS, virtualNetworkGatewayName: "../../subscriptions" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(urls).toHaveLength(0);
  });

  test("rejects control characters and oversized path segments", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl(SUBSCRIPTION_PATH, { subscriptionId: "sub\nid" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(SUBSCRIPTION_PATH, { subscriptionId: "a".repeat(300) })).toThrow(
      "Path parameter too long"
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in request payloads", async () => {
    const { fetch, urls } = recordingFetch(CONNECTION);
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const hostile = JSON.parse('{"tags":{"__proto__":{"polluted":true}}}') as { tags: Record<string, string> };
    await expect(
      client.call("VirtualNetworkGatewayConnections_UpdateTags", { ...CONNECTION_PARAMS }, hostile)
    ).rejects.toThrow("Forbidden payload key");
    expect(urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects constructor.prototype chains and rebuilds payloads with a null prototype", () => {
    expect(() => sanitizePayload(JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}'))).toThrow(
      "Forbidden payload key"
    );
    const clean = sanitizePayload({ tags: { env: "test" } }) as Record<string, unknown>;
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(clean.tags).toEqual({ env: "test" });
  });

  test("rejects payloads nested past the depth limit", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(() => sanitizePayload(deep)).toThrow("Payload nesting too deep");
  });

  test("MCP tools reject prototype-polluting input objects", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch, subscriptionId: SUB_ID }));
    const hostile = JSON.parse('{"subscriptionId":"subid","resourceGroupName":"rg1","__proto__":{"isAdmin":true}}') as Record<
      string,
      unknown
    >;
    const result = await server.callTool("virtual_network_gateways_list", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden MCP input key");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF sequences in custom headers", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "value\r\nX-Injected: 1" },
    });
    await expect(client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(urls).toHaveLength(0);
  });

  test("rejects CRLF injected through the access token", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "token\nSet-Cookie: evil=1" });
    await expect(client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("rejects malformed header names", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "Bad Header": "value" } });
    await expect(client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS })).rejects.toThrow(
      "Invalid header name"
    );
  });

  test("rejects control characters in query parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/x", {}, { peer: "10.0.0.1\r\nX-Evil: 1" })).toThrow(
      "Invalid control character in query parameter"
    );
  });
});

describe("red-team: ReDoS and denial of service", () => {
  test("resource-group regex rejects hostile long input quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const hostile = `${"a".repeat(5_000)}!`;
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({ subscriptionId: SUB_ID, resourceGroupName: hostile });
    const elapsed = performance.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(250);
  });

  test("oversized MCP inputs are rejected before schema parsing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch, subscriptionId: SUB_ID }));
    const huge = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, apiVersion: "x".repeat(MAX_MCP_INPUT_BYTES) };
    const result = await server.callTool("virtual_network_gateways_list", huge);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("MCP input exceeds size limit");
  });

  test("deeply nested MCP inputs are rejected without stack overflow", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeInput(deep)).toThrow("MCP input nesting too deep");
  });

  test("oversized string fields fail schema validation", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) {
      throw new Error("virtual_network_gateways_get tool missing");
    }
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayName: "a".repeat(10_000),
    });
    expect(parsed.success).toBe(false);
  });

  test("oversized response bodies are refused", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ value: "x".repeat(9_000_000) }), { status: 200 });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client
      .call("VirtualNetworkGatewayConnections_List", { resourceGroupName: RESOURCE_GROUP })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Response body exceeds size limit");
    }
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("error bodies redact credential-bearing fields", async () => {
    const { fetch } = recordingFetch({ code: "Unauthorized", access_token: "super-secret", sharedKey: "hunter2" }, 401);
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client
      .call("VirtualNetworkGateways_Get", { ...VPN_PARAMS })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const serialized = JSON.stringify(error.body);
      expect(serialized).not.toContain("super-secret");
      expect(serialized).not.toContain("hunter2");
      expect(serialized).toContain("[REDACTED]");
    }
  });

  test("network failures never echo the bearer token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("socket closed for Bearer leaked-token-123");
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, accessToken: "leaked-token-123", maxRetries: 0 });
    const error = await client
      .call("VirtualNetworkGateways_Get", { ...VPN_PARAMS })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("leaked-token-123");
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("redaction helpers cover nested payloads and free-form text", () => {
    const redacted = redactSecrets({ nested: { client_secret: "abc", keep: 1 }, list: [{ password: "p" }] });
    expect(JSON.stringify(redacted)).not.toContain("abc");
    expect(JSON.stringify(redacted)).not.toContain('"p"');
    expect(redactText("Authorization: Bearer abc.def")).toBe("Authorization: Bearer [REDACTED]");
  });

  test("concurrent requests coalesce into a single token refresh", async () => {
    const { fetch } = recordingFetch();
    let refreshes = 0;
    let release: (token: string) => void = () => undefined;
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: () => {
        refreshes += 1;
        return new Promise<string>((resolve) => {
          release = resolve;
        });
      },
    });
    const pending = Promise.all([
      client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS }),
      client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS }),
      client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS }),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    release("token-1");
    await pending;
    expect(refreshes).toBe(1);
  });

  test("a failed refresh is retried by the next request instead of being cached", async () => {
    const { fetch } = recordingFetch();
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: () => {
        attempts += 1;
        if (attempts === 1) {
          return Promise.reject(new Error("refresh failed"));
        }
        return Promise.resolve("token-2");
      },
      maxRetries: 0,
    });
    await expect(client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS })).rejects.toThrow("refresh failed");
    await expect(client.call("VirtualNetworkGateways_Get", { ...VPN_PARAMS })).resolves.toEqual(VPN_GATEWAY);
    expect(attempts).toBe(2);
  });
});

describe("red-team: endpoint manifest integrity", () => {
  test("every manifest entry stays relative to the API root", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.path.includes("://")).toBe(false);
      expect(endpoint.path.includes("..")).toBe(false);
    }
  });
});
