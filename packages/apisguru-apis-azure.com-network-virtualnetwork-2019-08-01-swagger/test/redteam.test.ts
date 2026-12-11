import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { errorResult } from "../src/mcp-schemas";
import { measureDepth, redactSecrets, sanitizeJson } from "../src/security";

const VNET_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";

const BASE_PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  virtualNetworkName: "vnet1",
};

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

function noFetch(): FetchLike {
  return async () => {
    throw new Error("network must not be reached");
  };
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative path cannot retarget the request host", () => {
    const client = new OrchidClient({ fetch: noFetch() });
    expect(() => client.buildUrl("//attacker.example/steal")).toThrow(
      "Protocol-relative request path rejected"
    );
    expect(() => client.buildUrl("/\\attacker.example")).toThrow("Backslash in request path");
  });

  test("credentials embedded in the base URL are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Credentials in base URL rejected");
  });

  test("control characters in the request path are refused", () => {
    const client = new OrchidClient({ fetch: noFetch() });
    expect(() => client.buildUrl("/subscriptions/x\tHost: evil")).toThrow(
      "Control character in request path"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot-dot traversal in a path parameter is rejected", async () => {
    const client = new OrchidClient({ fetch: noFetch() });
    await expect(
      client.virtualNetworksGet({ ...BASE_PARAMS, virtualNetworkName: "../../subscriptions/other" })
    ).rejects.toThrow("Path traversal sequence in path parameter");
  });

  test("percent-encoded traversal and encoded slashes are rejected", async () => {
    const client = new OrchidClient({ fetch: noFetch() });
    for (const name of ["%2e%2e%2fsecrets", "a%2Fb", "a%5Cb", "..", "a\\b"]) {
      await expect(
        client.subnetsGet({ ...BASE_PARAMS, subnetName: name })
      ).rejects.toThrow(/Path (traversal sequence|separator) in path parameter/);
    }
  });

  test("raw separators are rejected while benign values stay one encoded segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.virtualNetworksGet({ ...BASE_PARAMS, virtualNetworkName: "a/b" })
    ).rejects.toThrow("Path separator in path parameter");
    await client.virtualNetworksGet({ ...BASE_PARAMS, virtualNetworkName: "my vnet" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/virtualNetworks/my%20vnet")).toBe(true);
    expect(pathname.split("/").filter(Boolean)).toHaveLength(8);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson rejects __proto__ and constructor.prototype keys", () => {
    const proto = JSON.parse('{"__proto__":{"polluted":true}}');
    expect(() => sanitizeJson(proto)).toThrow("Rejected unsafe property name");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}');
    expect(() => sanitizeJson(nested)).toThrow("Rejected unsafe property name");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query keys that could pollute the query object are rejected", () => {
    const client = new OrchidClient({ fetch: noFetch() });
    const query: Record<string, string> = JSON.parse('{"__proto__":"evil"}');
    expect(() => client.buildUrl("/subscriptions/x", query)).toThrow(
      "Rejected unsafe property name"
    );
  });

  test("MCP body payloads carrying __proto__ are refused before the handler runs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_create_or_update");
    if (!tool) {
      throw new Error("tool missing");
    }
    const body = JSON.parse('{"tags":{"__proto__":{"isAdmin":true}},"location":"westus"}');
    const result = await tool.handler({ ...BASE_PARAMS, body });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Rejected unsafe property name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a configured header value is refused", async () => {
    const client = new OrchidClient({
      fetch: noFetch(),
      maxRetries: 0,
      headers: { "X-Test": "a\r\nX-Injected: 1" },
    });
    await expect(client.virtualNetworksListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("CRLF in a header name or in the bearer token is refused", async () => {
    const badName = new OrchidClient({
      fetch: noFetch(),
      maxRetries: 0,
      headers: { "X-Test\r\nX-Injected": "1" },
    });
    await expect(badName.virtualNetworksListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid header name rejected"
    );
    const badToken = new OrchidClient({
      fetch: noFetch(),
      maxRetries: 0,
      accessToken: "abc\r\nX-Injected: 1",
    });
    await expect(badToken.virtualNetworksListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("control characters in query values are refused", async () => {
    const client = new OrchidClient({ fetch: noFetch() });
    await expect(
      client.virtualNetworksCheckIPAddressAvailability({
        ...BASE_PARAMS,
        ipAddress: "10.0.0.1\r\nHost: evil",
      })
    ).rejects.toThrow("Control character in query parameter: ipAddress");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested tool payloads are refused without echoing the payload", async () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(measureDepth(deep)).toBeGreaterThan(12);
    const server = createMcpServer(new OrchidClient({ fetch: noFetch() }));
    const result = await server.callTool("virtual_networks_create_or_update", {
      ...BASE_PARAMS,
      body: { properties: { subnets: [deep] } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Payload nesting too deep");
  });

  test("oversized strings and arrays are rejected by the bounded schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "subnets_create_or_update");
    if (!tool) {
      throw new Error("tool missing");
    }
    const huge = "a".repeat(20_000);
    const oversizedString = tool.inputSchema.safeParse({
      ...BASE_PARAMS,
      subnetName: huge,
      apiVersion: huge,
    });
    expect(oversizedString.success).toBe(false);
    const oversizedArray = tool.inputSchema.safeParse({
      ...BASE_PARAMS,
      body: { properties: { addressPrefixes: new Array(300).fill("10.0.0.0/16") } },
    });
    expect(oversizedArray.success).toBe(false);
    const pathological = `a${"a.".repeat(5_000)}`;
    const started = Date.now();
    const redos = tool.inputSchema.safeParse({ ...BASE_PARAMS, subnetName: pathological });
    expect(redos.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("API error messages never contain the bearer token", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ message: `bad token ${token}` }, 500));
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client
      .virtualNetworksGet(BASE_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.message).not.toContain(token);
    }
  });

  test("errorResult redacts bearer credentials from surfaced messages", () => {
    const result = errorResult(new ApiError("unauthorized Bearer abc123secret", 401, null));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("[redacted]");
    expect(result.content[0]?.text).not.toContain("abc123secret");
    expect(redactSecrets("token=abcd", ["abcd"])).toBe("token=[redacted]");
  });

  test("concurrent 401 responses trigger exactly one OAuth refresh", async () => {
    let refreshCalls = 0;
    let release: (token: string) => void = () => undefined;
    const pending = new Promise<string>((resolve) => {
      release = resolve;
    });
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer old-token" ? json({ message: "expired" }, 401) : json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      accessToken: "old-token",
      maxRetries: 3,
      baseDelayMs: 1,
      refreshOAuth: async () => {
        refreshCalls += 1;
        return pending;
      },
    });
    const inFlight = Array.from({ length: 5 }, () =>
      client.virtualNetworksGet(BASE_PARAMS)
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(refreshCalls).toBe(1);
    release("new-token");
    await Promise.all(inFlight);
    expect(refreshCalls).toBe(1);
    expect(calls.length).toBeGreaterThanOrEqual(10);
  });

  test("a stale token is replaced by the refreshed one on the wire", async () => {
    const seen: string[] = [];
    const { fetch } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      return auth === "Bearer stale" ? json({ message: "expired" }, 401) : json({});
    });
    const client = new OrchidClient({
      fetch,
      accessToken: "stale",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshOAuth: async () => "fresh",
    });
    await client.virtualNetworksGet(BASE_PARAMS);
    expect(seen).toEqual(["Bearer stale", "Bearer fresh"]);
  });
});

describe("redteam: endpoint inventory still complete", () => {
  test("the full OpenAPI surface is still exposed after hardening", () => {
    const expected = [
      `GET ${VNET_PATH}`,
      `PUT ${VNET_PATH}`,
      `PATCH ${VNET_PATH}`,
      `DELETE ${VNET_PATH}`,
    ];
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const key of expected) {
      expect(keys).toContain(key);
    }
    expect(MCP_TOOLS).toHaveLength(20);
  });
});
