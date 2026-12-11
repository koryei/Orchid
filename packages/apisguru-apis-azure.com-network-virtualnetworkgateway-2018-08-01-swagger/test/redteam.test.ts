import { describe, expect, test } from "bun:test";
import {
  ApiError,
  VirtualNetworkGatewayClient,
  createClient,
  type FetchLike,
  type TokenProvider,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";
const CONN = "connS2S";
const neverFetch: FetchLike = async () => {
  throw new Error("fetch must not be reached");
};

describe("redteam: SSRF / origin override", () => {
  test("absolute URLs, credentials and non-http schemes cannot retarget the request", () => {
    const client = new VirtualNetworkGatewayClient({ fetch: neverFetch });
    expect(client.buildUrl("https://evil.test/steal").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("//evil.test/steal").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("http://169.254.169.254/latest/meta-data").origin).toBe(
      "https://management.azure.com"
    );
    expect(() => new VirtualNetworkGatewayClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/p")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new VirtualNetworkGatewayClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/p")
    ).toThrow("Credentials in base URL rejected");
    expect(client.buildUrl("/subscriptions/x").host).toBe("management.azure.com");
  });

  test("host-injection payloads in path parameters stay on the management origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    await client.getVirtualNetworkGateway(SUB, RG, "@evil.test");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.endsWith("/virtualNetworkGateways/%40evil.test")).toBe(true);
    await expect(client.getVirtualNetworkGateway(SUB, RG, "gw\r\nHost: evil.test")).rejects.toThrow(
      "Control character rejected"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dot segments and encoded slashes are rejected", async () => {
    const client = new VirtualNetworkGatewayClient({ fetch: neverFetch, maxRetries: 0 });
    const payloads = ["..", ".", "../..", "%2e%2e", "%252e%252e", "..%2f..%2fadmin", "a/b", "a\\b", "%2fadmin"];
    for (const payload of payloads) {
      const outcome = await client.getVirtualNetworkGateway(SUB, payload, GW).then(
        () => "resolved",
        (error: unknown) => (error instanceof Error ? error.message : "unknown")
      );
      expect(outcome).not.toBe("resolved");
    }
    await expect(client.getVirtualNetworkGateway(SUB, "%2e%2e", GW)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getVirtualNetworkGateway(SUB, "a%2Fb", GW)).rejects.toThrow(
      "Path separator rejected"
    );
    await expect(client.getVirtualNetworkGateway(SUB, "%00", GW)).rejects.toThrow(
      "Control character rejected"
    );
    await expect(client.getVirtualNetworkGateway(SUB, "", GW)).rejects.toThrow("Missing path parameter");
  });

  test("oversized path parameters are rejected before any request is built", async () => {
    const client = createClient({ fetch: neverFetch, maxRetries: 0 });
    await expect(client.getLocalNetworkGateway(SUB, RG, "x".repeat(4096))).rejects.toThrow(
      "Path parameter too long"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("request bodies carrying __proto__ or constructor.prototype are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new VirtualNetworkGatewayClient({ fetch, maxRetries: 0 });
    const polluted = JSON.parse('{"location":"centralus","__proto__":{"isAdmin":true}}');
    await expect(client.createOrUpdateVirtualNetworkGateway(SUB, RG, GW, polluted)).rejects.toThrow(
      "Prototype pollution key rejected: __proto__"
    );
    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(client.createOrUpdateConnection(SUB, RG, CONN, nested)).rejects.toThrow(
      "Prototype pollution key rejected: constructor"
    );
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query keys and MCP inputs cannot reach the object prototype", async () => {
    const client = new VirtualNetworkGatewayClient({ fetch: neverFetch });
    const query = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/p", query)).toThrow("Prototype pollution key rejected");

    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch: neverFetch }));
    const pollutedInput = JSON.parse('{"subscriptionId":"s","resourceGroupName":"rg","__proto__":{"x":1}}');
    const result = await server.callTool("gateways_list", pollutedInput);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("header names and values with CRLF, NUL or invalid tokens are rejected", async () => {
    expect(
      () => new VirtualNetworkGatewayClient({ fetch: neverFetch, headers: { "X-Test": "ok\r\nX-Evil: 1" } })
    ).toThrow("Invalid CRLF sequence in header value");
    expect(
      () => new VirtualNetworkGatewayClient({ fetch: neverFetch, headers: { "X-Test": "ok\u0000" } })
    ).toThrow("Invalid CRLF sequence in header value");
    expect(
      () => new VirtualNetworkGatewayClient({ fetch: neverFetch, headers: { "Bad Name": "v" } })
    ).toThrow("Invalid header name");

    const { fetch, calls } = mockFetch(() => json({}));
    const tokenInjection = new VirtualNetworkGatewayClient({
      fetch,
      token: "abc\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(tokenInjection.listLocalNetworkGateways(SUB, RG)).rejects.toThrow("Invalid CRLF");
    expect(calls).toHaveLength(0);
  });

  test("oversized header values are refused", () => {
    expect(
      () => new VirtualNetworkGatewayClient({ fetch: neverFetch, headers: { "X-Oversized": "a".repeat(9000) } })
    ).toThrow("Header value too long");
  });
});

describe("redteam: ReDoS and payload amplification", () => {
  test("MCP schemas reject deeply nested payloads", async () => {
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch: neverFetch }));
    let deep: Record<string, unknown> = { value: "leaf" };
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    const deepResult = await server.callTool("gateways_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
      body: deep,
    });
    expect(deepResult.isError).toBe(true);
    expect(deepResult.content[0]?.text).toContain("Input nesting too deep");
  });

  test("MCP schemas reject node-count amplification in bounded time", async () => {
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch: neverFetch }));
    const manyConfigurations = Array.from({ length: 25_000 }, (_, index) => ({
      id: `ip-${index}`,
      name: "default",
    }));
    const started = Date.now();
    const result = await server.callTool("gateways_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
      body: { properties: { ipConfigurations: manyConfigurations } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Input too large");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("SDK bodies that nest too deeply or serialize too large are rejected", async () => {
    const client = new VirtualNetworkGatewayClient({ fetch: neverFetch, maxRetries: 0 });
    let deep: Record<string, unknown> = { tags: {} };
    for (let i = 0; i < 64; i += 1) {
      deep = { properties: deep };
    }
    await expect(client.createOrUpdateVirtualNetworkGateway(SUB, RG, GW, deep)).rejects.toThrow(
      "Request payload nesting too deep"
    );
    const huge = { tags: { blob: "a".repeat(300_000) } };
    await expect(client.updateVirtualNetworkGatewayTags(SUB, RG, GW, huge)).rejects.toThrow(
      "Request payload too large"
    );
  });

  test("MCP identifier schemas bound hostile long strings", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "gateways_get");
    if (!tool) {
      throw new Error("gateways_get tool missing");
    }
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkGatewayName: "a".repeat(10_000),
    });
    expect(parsed.success).toBe(false);
  });
});

describe("redteam: auth leakage and OAuth refresh race", () => {
  test("tokens never leak into thrown error messages", async () => {
    const secret = "super-secret-bearer-token-value";
    const { fetch } = mockFetch(() => json({ message: `bad token ${secret}` }, 403));
    const client = new VirtualNetworkGatewayClient({ fetch, token: secret, maxRetries: 0 });
    const error = await client.listVirtualNetworkGateways(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toBe(
        `HTTP 403 for GET /subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways`
      );
    }
  });

  test("concurrent calls share exactly one token refresh", async () => {
    let refreshes = 0;
    const provider: TokenProvider = async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider });
    await Promise.all([
      client.listVirtualNetworkGateways(SUB, RG),
      client.listLocalNetworkGateways(SUB, RG),
      client.listConnections(SUB, RG),
      client.listVirtualNetworkGateways(SUB, RG),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 triggers at most one refresh and retry", async () => {
    let issued = 0;
    const provider: TokenProvider = () => {
      issued += 1;
      return `fresh-${issued}`;
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json({ value: [] })
    );
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider, maxRetries: 2 });
    const result = await client.listVirtualNetworkGateways(SUB, RG);
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer fresh-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer fresh-2");
    expect(issued).toBe(2);
  });

  test("invalidateToken forces the next call to refresh once", async () => {
    let refreshes = 0;
    const provider: TokenProvider = () => {
      refreshes += 1;
      return `t-${refreshes}`;
    };
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider });
    await client.listVirtualNetworkGateways(SUB, RG);
    await client.listVirtualNetworkGateways(SUB, RG);
    expect(refreshes).toBe(1);
    client.invalidateToken();
    await client.listVirtualNetworkGateways(SUB, RG);
    expect(refreshes).toBe(2);
  });
});

describe("redteam: MCP surface integrity", () => {
  test("every tool rejects hostile extra keys and unknown tools are refused", async () => {
    const tools = createMcpTools(new VirtualNetworkGatewayClient({ fetch: neverFetch }));
    expect(tools).toHaveLength(31);
    for (const tool of tools) {
      const extra = tool.inputSchema.safeParse({ unexpected: true, __proto__: { polluted: 1 } });
      expect(extra.success).toBe(false);
    }
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch: neverFetch }));
    const unknown = await server.callTool("rm -rf", {});
    expect(unknown.isError).toBe(true);
  });
});
