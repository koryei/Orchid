import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { assertSafeJsonPayload, assertSafePathParam, redactSecrets } from "../src/security";
import { GATEWAY, GATEWAY_PARAMS, RG, RG_PARAMS } from "./fixtures";

const TOKEN = "super-secret-token-value";

interface Recorded {
  url: URL;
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
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SSRF and origin override", () => {
  test("rejects absolute and protocol-relative path parameters instead of switching origin", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const attacks = [
      "https://attacker.example/steal",
      "//attacker.example/steal",
      "http://169.254.169.254/latest/meta-data",
      "@attacker.example",
    ];
    for (const attack of attacks) {
      await expect(
        client.virtualNetworkGatewaysGet({ ...GATEWAY_PARAMS, virtualNetworkGatewayName: attack })
      ).rejects.toThrow("Unsafe path parameter");
    }
    expect(calls).toHaveLength(0);
  });

  test("keeps every built URL on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "subid" }, { "api-version": "2017-08-01" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid");
  });

  test("rejects non-http base URLs and origin-escaping templates", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "gopher://attacker.example" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("Path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const attacks = [
      "../other-resource",
      "..%2fother-resource",
      "%2e%2e%2fother-resource",
      "%252e%252e%252fother-resource",
      "..\\windows",
      "a/b",
      "a%2Fb",
      "a%00b",
      "a%0d%0aInjected: 1",
    ];
    for (const attack of attacks) {
      await expect(
        client.virtualNetworkGatewaysGet({ ...GATEWAY_PARAMS, virtualNetworkGatewayName: attack })
      ).rejects.toThrow("Unsafe path parameter");
    }
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized path parameters and encodes safe ones", () => {
    expect(() => assertSafePathParam("name", "a".repeat(300))).toThrow("Invalid length");
    expect(assertSafePathParam("name", "gw (1).prod")).toBe("gw%20(1).prod");
  });
});

describe("Prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys inside request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const body = JSON.parse('{"location":"eastus","properties":{"__proto__":{"polluted":true}}}');
    await expect(
      client.virtualNetworkGatewaysCreateOrUpdate(GATEWAY_PARAMS, body as unknown as typeof GATEWAY)
    ).rejects.toThrow("Forbidden JSON key");
    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"polluted":true}}}}');
    expect(() => assertSafeJsonPayload(nested)).toThrow("Forbidden JSON key");
    expect(calls).toHaveLength(0);
  });

  test("MCP tools refuse polluting payloads before calling the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const create = tools.find((entry) => entry.name === "virtual_network_gateways_create_or_update");
    if (!create) {
      throw new Error("create tool missing");
    }
    const payload = JSON.parse('{"subscriptionId":"subid","resourceGroupName":"rg","body":{"__proto__":{"x":1}}}');
    const result = await create.handler(payload);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("redaction rebuilds objects without inherited keys", () => {
    const hostile = JSON.parse('{"a":"token","__proto__":{"leaked":true}}');
    const redacted = redactSecrets(hostile, "token") as Record<string, unknown>;
    expect(redacted["a"]).toBe("[redacted]");
    expect(Object.keys(redacted)).toEqual(["a"]);
    expect(({} as Record<string, unknown>)["leaked"]).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF in custom headers and in the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const badHeader = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "value\r\nX-Injected: 1" },
    });
    await expect(badHeader.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("Invalid CRLF sequence");

    const badToken = new OrchidClient({ fetch, maxRetries: 0, accessToken: `${TOKEN}\r\nX-Injected: 1` });
    await expect(badToken.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("Invalid CRLF sequence");

    const badName = new OrchidClient({ fetch, maxRetries: 0, headers: { "Bad Name": "value" } });
    await expect(badName.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("rejects control characters and oversized header values", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY));
    const nul = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "value\u0000tail" } });
    await expect(nul.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("Invalid control character");
    const huge = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a".repeat(9000) } });
    await expect(huge.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("Header value too long");
  });

  test("rejects CRLF inside query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.virtualNetworkGatewaysReset(GATEWAY_PARAMS, "10.0.0.4\r\nX-Injected: 1")
    ).rejects.toThrow("Invalid control character in query parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("ReDoS and resource exhaustion", () => {
  test("rejects deeply nested payloads without exhausting the stack", () => {
    let deep = "1";
    const depth = 5_000;
    for (let i = 0; i < depth; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const parsed = JSON.parse(deep);
    expect(() => assertSafeJsonPayload(parsed)).toThrow("nested too deeply");
  });

  test("rejects oversized and huge-array payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const huge = { location: "x".repeat(2_000_000), properties: {} };
    await expect(
      client.virtualNetworkGatewaysCreateOrUpdate(GATEWAY_PARAMS, huge as unknown as typeof GATEWAY)
    ).rejects.toThrow("too large");
    expect(calls).toHaveLength(0);
  });

  test("Zod schemas bound string, array and nesting length", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    expect(tool.inputSchema.safeParse({ ...GATEWAY_PARAMS, subscriptionId: "a".repeat(100_000) }).success).toBe(false);
    const create = MCP_TOOLS.find((entry) => entry.name === "virtual_network_gateways_create_or_update");
    if (!create) {
      throw new Error("create tool missing");
    }
    const manyIps = {
      ...GATEWAY_PARAMS,
      body: { properties: { ipConfigurations: Array.from({ length: 5_000 }, () => ({})) } },
    };
    expect(create.inputSchema.safeParse(manyIps).success).toBe(false);
  });
});

describe("Auth token leakage and refresh races", () => {
  test("error bodies never echo the bearer token", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: "Unauthorized", message: `bad token ${TOKEN}` }, 401, { "X-Echo": TOKEN })
    );
    const client = new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body)).not.toContain(TOKEN);
      expect(JSON.stringify(error.body)).toContain("[redacted]");
      expect(error.message).not.toContain(TOKEN);
    }
  });

  test("rejected tool input never reflects the secret back", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GATEWAY)).fetch }));
    const result = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: `${TOKEN}../escape`,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "gw",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("concurrent requests share one token refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return TOKEN;
      },
    });
    await Promise.all([
      client.virtualNetworkGatewaysGet(GATEWAY_PARAMS),
      client.virtualNetworkGatewaysGet(GATEWAY_PARAMS),
      client.virtualNetworkGatewaysGet(GATEWAY_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    }
  });
});
