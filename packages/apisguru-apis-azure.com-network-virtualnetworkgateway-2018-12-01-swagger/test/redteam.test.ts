import { describe, expect, test } from "bun:test";
import {
  ApiError,
  InputRejectedError,
  MAX_PARAM_LENGTH,
  OrchidClient,
  createMcpTools,
  redactSecrets,
  safeJsonParse,
} from "../src/index";
import { hostile, json, nested, recordingFetch } from "./debug-probe";

const SUB = "subid";
const RG = "rg1";

describe("red team: SSRF and origin override", () => {
  test("refuses a base URL that smuggles credentials to override the origin", () => {
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com@evil.test" })).toThrow(InputRejectedError);
  });

  test("refuses non-http base URL schemes before any request is made", () => {
    const client = new OrchidClient({ baseUrl: "javascript:alert(1)" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("keeps a hostile path parameter on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways",
      { subscriptionId: SUB, resourceGroupName: "https://evil.test" }
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname).toContain("https%3A%2F%2Fevil.test");
  });
});

describe("red team: path traversal", () => {
  test("rejects dot-dot traversal in a path parameter", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworkGatewaysGet(SUB, "../../subscriptions", "gw")).rejects.toThrow(
      "Path traversal blocked"
    );
  });

  test("rejects percent-encoded traversal and encoded slashes", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworkGatewaysGet(SUB, RG, "%2e%2e%2fsecrets")).rejects.toThrow(
      "Path traversal blocked"
    );
    await expect(client.virtualNetworkGatewaysGet(SUB, RG, "a%2Fb")).rejects.toThrow("Path traversal blocked");
    await expect(client.virtualNetworkGatewaysGet(SUB, RG, "a%5Cb")).rejects.toThrow("Path traversal blocked");
  });

  test("rejects oversized path parameters", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworkGatewaysGet(SUB, RG, "a".repeat(MAX_PARAM_LENGTH + 1))).rejects.toThrow(
      "Path parameter too long"
    );
  });
});

describe("red team: prototype pollution", () => {
  test("rejects a request body carrying a __proto__ key", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const payload = hostile('{"__proto__":{"polluted":true}}');
    await expect(client.virtualNetworkGatewayConnectionsCreateOrUpdate(SUB, RG, "conn", payload)).rejects.toThrow(
      "prototype-polluting key"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects a request body carrying constructor.prototype", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const payload = hostile('{"constructor":{"prototype":{"polluted":true}}}');
    await expect(client.virtualNetworkGatewayConnectionsCreateOrUpdate(SUB, RG, "conn", payload)).rejects.toThrow(
      "prototype-polluting key"
    );
  });

  test("purges __proto__ from a hostile response body", () => {
    const parsed = safeJsonParse('{"__proto__":{"polluted":true},"kept":1}') as Record<string, unknown>;
    expect(Object.keys(parsed)).toEqual(["kept"]);
    expect(parsed.kept).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schema refuses a prototype-polluting body", () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_create_or_update");
    if (!tool) throw new Error("create_or_update tool missing");
    const result = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "gw",
      body: hostile('{"__proto__":{"polluted":true}}'),
    });
    expect(result.success).toBe(false);
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects a bearer token containing CRLF", () => {
    expect(() => new OrchidClient({ token: "abc\r\nX-Injected: 1" })).toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF in a custom header value", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Injected: 1" } });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF in a query parameter", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.virtualNetworkGatewaysGetAdvertisedRoutes(SUB, RG, "gw", "10.0.0.1\r\nX-Injected: 1")
    ).rejects.toThrow("Invalid control character in query parameter");
  });

  test("MCP schema refuses CRLF in a path parameter", () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) throw new Error("get tool missing");
    const result = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "gw\r\nX-Injected: 1",
    });
    expect(result.success).toBe(false);
  });
});

describe("red team: denial of service in schemas", () => {
  test("rejects a deeply nested body before serialization", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworkGatewayConnectionsCreateOrUpdate(SUB, RG, "conn", nested(64))).rejects.toThrow(
      "nested too deeply"
    );
  });

  test("MCP schema rejects a deeply nested body", () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_create_or_update");
    if (!tool) throw new Error("create_or_update tool missing");
    const result = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "gw",
      body: nested(64),
    });
    expect(result.success).toBe(false);
  });

  test("rejects an oversized path parameter quickly", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const started = Date.now();
    await expect(client.virtualNetworkGatewaysGet(SUB, RG, "a".repeat(200_000))).rejects.toThrow(
      "Path parameter too long"
    );
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("red team: token leakage and refresh races", () => {
  test("redacts bearer tokens from surfaced text", () => {
    const redacted = redactSecrets("Authorization: Bearer super.secret.token");
    expect(redacted).not.toContain("super.secret.token");
    expect(redacted).toContain("[REDACTED]");
  });

  test("API errors never contain the bearer token", async () => {
    const { fetch } = recordingFetch(() => json({ message: "Bearer super.secret.token rejected" }, 401));
    const client = new OrchidClient({ fetch, token: "super.secret.token", maxRetries: 0 });
    const error = await client.virtualNetworkGatewaysList(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("super.secret.token");
    }
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      await Promise.resolve();
      return "shared-token";
    };
    const { fetch, urls } = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, tokenProvider });
    await Promise.all([
      client.virtualNetworkGatewaysList(SUB, RG),
      client.virtualNetworkGatewaysList(SUB, RG),
      client.virtualNetworkGatewaysList(SUB, RG),
      client.virtualNetworkGatewaysList(SUB, RG),
      client.virtualNetworkGatewaysList(SUB, RG),
    ]);
    expect(refreshes).toBe(1);
    expect(urls).toHaveLength(5);
  });

  test("invalidating the token forces exactly one new refresh", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch } = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, tokenProvider });
    await client.virtualNetworkGatewaysList(SUB, RG);
    await client.virtualNetworkGatewaysList(SUB, RG);
    expect(refreshes).toBe(1);
    client.invalidateToken();
    await client.virtualNetworkGatewaysList(SUB, RG);
    expect(refreshes).toBe(2);
  });
});
