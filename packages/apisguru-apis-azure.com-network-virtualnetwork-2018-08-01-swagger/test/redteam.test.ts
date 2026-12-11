import { describe, expect, test } from "bun:test";
import {
  UnsafeInputError,
  buildPath,
  createClient,
  parseSafeJson,
  redactSecrets,
  sanitizePathParam,
} from "../src/client.js";
import { createTools, findTool } from "../src/mcp.js";
import { measureDepth } from "../src/security.js";
import {
  CRLF_VALUE,
  SECRET_TOKEN,
  TRAVERSAL_PAYLOADS,
  constructorPollution,
  deepPayload,
  oversizedPayload,
  protoPollution,
} from "./_redteam_head.js";

const VNET = {
  id: "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1",
  location: "westus",
  name: "vnet1",
};

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
}

function makeFetch(status = 200, body: unknown = { value: [] }): {
  fetch: typeof globalThis.fetch;
  calls: Call[];
} {
  const calls: Call[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL pointing at an unlisted origin", () => {
    expect(() => createClient({ baseUrl: "https://169.254.169.254" })).toThrow(UnsafeInputError);
    expect(() => createClient({ baseUrl: "https://evil.example.net" })).toThrow("allow-listed");
  });

  test("refuses a base URL carrying embedded credentials", () => {
    expect(() => createClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "must not embed credentials"
    );
  });

  test("refuses a non-http scheme in the base URL", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
  });

  test("rejects an origin override inside a path parameter", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.getVirtualNetwork({
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
        virtualNetworkName: "https://attacker.example/x",
      })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a protocol-relative path parameter", () => {
    expect(() => sanitizePathParam("//attacker.example/x")).toThrow("origin override");
  });

  test("rejects a cross-origin nextLink while paging", async () => {
    const mock = makeFetch(200, { value: [VNET], nextLink: "https://attacker.example/next?page=2" });
    const client = createClient({ fetch: mock.fetch });
    await expect(client.listAllVirtualNetworksPaged({ subscriptionId: "sub-1" })).rejects.toThrow(
      "nextLink origin mismatch"
    );
    expect(mock.calls.length).toBe(1);
  });

  test("keeps every request on the configured origin", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://management.azure.com" });
    await client.listSubnets({ subscriptionId: "sub-1", resourceGroupName: "rg1", virtualNetworkName: "vnet1" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1/subnets"
    );
  });
});

describe("redteam: path traversal", () => {
  test("rejects every traversal payload form", () => {
    for (const payload of TRAVERSAL_PAYLOADS) {
      expect(() => sanitizePathParam(payload)).toThrow(UnsafeInputError);
    }
  });

  test("rejects dot-dot traversal in a path parameter", () => {
    expect(() => sanitizePathParam("../../admin")).toThrow("path traversal");
    expect(() => sanitizePathParam("a/..%2f/b")).toThrow("path traversal");
  });

  test("rejects encoded dots and encoded slashes", () => {
    expect(() => sanitizePathParam("a%2e%2e/b")).toThrow(UnsafeInputError);
    expect(() => sanitizePathParam("a%2Fb")).toThrow("encoded path separator");
    expect(() => sanitizePathParam("a%5Cb")).toThrow("encoded path separator");
  });

  test("rejects backslashes and NUL bytes", () => {
    expect(() => sanitizePathParam("a\\b")).toThrow("path traversal");
    expect(() => sanitizePathParam("a\u0000b")).toThrow("control characters");
  });

  test("encodes benign separators instead of dropping them", () => {
    expect(sanitizePathParam("rg one/vnet one")).toBe("rg%20one/vnet%20one");
    expect(sanitizePathParam("a?b")).toBe("a%3Fb");
  });

  test("buildPath refuses an unresolved placeholder", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}/x/{other}", { subscriptionId: "s" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("client blocks traversal before any request is issued", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.deleteSubnet({
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
        virtualNetworkName: "vnet1",
        subnetName: "..%2f..%2fadmin",
      })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ keys in a JSON body", () => {
    expect(() => parseSafeJson(JSON.stringify(protoPollution()))).toThrow("forbidden key: __proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects constructor.prototype keys in a JSON body", () => {
    expect(() => parseSafeJson(JSON.stringify(constructorPollution()))).toThrow(UnsafeInputError);
  });

  test("rejects pollution keys smuggled through a path parameter", () => {
    expect(() => sanitizePathParam("__proto__")).toThrow("prototype pollution");
    expect(() => sanitizePathParam("constructor.prototype")).toThrow("prototype pollution");
  });

  test("MCP schema rejects a pollution key at the top level", () => {
    const tool = findTool("virtual_networks_list");
    expect(tool).toBeDefined();
    if (!tool) return;
    const hostile = JSON.parse('{"subscriptionId":"s","resourceGroupName":"rg","__proto__":{"x":1}}');
    expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
  });

  test("MCP handler refuses a pollution key in the body", async () => {
    const mock = makeFetch();
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "virtual_networks_create_or_update");
    expect(tool).toBeDefined();
    if (!tool) return;
    const hostile = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"rg","virtualNetworkName":"v","body":{"__proto__":{"x":1}}}'
    );
    await expect(tool.handler(hostile)).rejects.toThrow("forbidden key");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in a custom header value", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": CRLF_VALUE } });
    await expect(client.listAllVirtualNetworks({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF in the access token", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch, accessToken: `abc${CRLF_VALUE}` });
    await expect(client.listAllVirtualNetworks({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an invalid header name", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch, headers: { "bad header": "value" } });
    await expect(client.listAllVirtualNetworks({ subscriptionId: "sub-1" })).rejects.toThrow("Invalid header name");
  });

  test("rejects CRLF in a query parameter", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.checkIPAddressAvailability({
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
        virtualNetworkName: "vnet1",
        ipAddress: `10.0.0.1${CRLF_VALUE}`,
      })
    ).rejects.toThrow("control characters");
    expect(mock.calls.length).toBe(0);
  });

  test("sends a clean Authorization header for a safe token", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch, accessToken: SECRET_TOKEN });
    await client.listAllVirtualNetworks({ subscriptionId: "sub-1" });
    expect(mock.calls[0]?.headers.authorization).toBe(`Bearer ${SECRET_TOKEN}`);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects an oversized JSON payload before parsing", () => {
    expect(() => parseSafeJson(oversizedPayload(300_000))).toThrow("exceeds");
  });

  test("rejects deeply nested JSON", () => {
    expect(() => parseSafeJson(deepPayload(200))).toThrow("nests deeper");
    expect(measureDepth(JSON.parse('[{"a":[1]}]'))).toBe(4);
  });

  test("rejects malformed JSON without leaking parser internals", () => {
    expect(() => parseSafeJson("{not json")).toThrow("Malformed JSON payload");
  });

  test("MCP handler refuses a deeply nested body quickly", async () => {
    const mock = makeFetch();
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "subnets_create_or_update");
    expect(tool).toBeDefined();
    if (!tool) return;
    const hostile = {
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkName: "v",
      subnetName: "n",
      body: JSON.parse(deepPayload(64)),
    };
    const started = Date.now();
    await expect(tool.handler(hostile)).rejects.toThrow("nests deeper");
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(mock.calls.length).toBe(0);
  });

  test("MCP schema rejects path parameters carrying traversal", () => {
    const tool = findTool("subnets_get");
    expect(tool).toBeDefined();
    if (!tool) return;
    const hostile = {
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkName: "v",
      subnetName: "../../etc/passwd",
    };
    expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
  });

  test("MCP schema rejects control characters in identifiers", () => {
    const tool = findTool("virtual_networks_list_all");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ subscriptionId: "sub\r\n1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "s".repeat(10_000) }).success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts bearer tokens from arbitrary text", () => {
    const text = redactSecrets(`Authorization: Bearer ${SECRET_TOKEN}`);
    expect(text).not.toContain(SECRET_TOKEN);
    expect(text).toContain("[REDACTED]");
  });

  test("redacts JWT-shaped and key=value secrets", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
    expect(redactSecrets(`token=${jwt}`)).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(redactSecrets('{"access_token":"abcdef123456"}')).not.toContain("abcdef123456");
  });

  test("token refresh failures never echo the token", async () => {
    const mock = makeFetch();
    const client = createClient({
      fetch: mock.fetch,
      accessToken: async () => {
        throw new Error(`refresh rejected for Bearer ${SECRET_TOKEN}`);
      },
    });
    let message = "";
    try {
      await client.listAllVirtualNetworks({ subscriptionId: "sub-1" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("Token refresh failed");
    expect(message).not.toContain(SECRET_TOKEN);
    expect(mock.calls.length).toBe(0);
  });

  test("concurrent requests share a single token refresh", async () => {
    const mock = makeFetch();
    let providerCalls = 0;
    const client = createClient({
      fetch: mock.fetch,
      accessToken: async () => {
        providerCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return SECRET_TOKEN;
      },
    });
    await Promise.all([
      client.listAllVirtualNetworks({ subscriptionId: "sub-1" }),
      client.listAllVirtualNetworks({ subscriptionId: "sub-1" }),
      client.listAllVirtualNetworks({ subscriptionId: "sub-1" }),
      client.listAllVirtualNetworks({ subscriptionId: "sub-1" }),
    ]);
    expect(providerCalls).toBe(1);
    expect(client.tokenRefreshCount).toBe(1);
    expect(mock.calls.length).toBe(4);
    for (const call of mock.calls) {
      expect(call.headers.authorization).toBe(`Bearer ${SECRET_TOKEN}`);
    }
  });

  test("a failed refresh is not cached as success", async () => {
    const mock = makeFetch();
    let attempts = 0;
    const client = createClient({
      fetch: mock.fetch,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("transient failure");
        }
        return SECRET_TOKEN;
      },
    });
    await expect(client.listAllVirtualNetworks({ subscriptionId: "sub-1" })).rejects.toThrow("Token refresh failed");
    const result = await client.listAllVirtualNetworks({ subscriptionId: "sub-1" });
    expect(result).toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});
