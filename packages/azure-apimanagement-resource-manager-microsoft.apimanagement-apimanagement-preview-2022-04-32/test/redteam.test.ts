import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type FetchLike,
  type GatewayContract,
  type GatewayHostnameConfigurationContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { GATEWAY, GATEWAY_ID, SERVICE, TEMPLATES } from "./fixtures";

const GATEWAY_PARAMS = { ...SERVICE, gatewayId: GATEWAY_ID } as const;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const okFetch: FetchLike = async () => json(GATEWAY);

const TOKEN = "supersecret-bearer-token-value";

describe("red team: SSRF and origin override", () => {
  test("refuses origin-override path values, credentialed bases and non-http protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.gateway, { ...GATEWAY_PARAMS, gatewayId: "gw1@evil.example" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(TEMPLATES.gateway, { ...GATEWAY_PARAMS, gatewayId: "gw1?target=evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl(TEMPLATES.gateways, SERVICE)
    ).toThrow("Credentials are not allowed");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl(TEMPLATES.gateways)).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl(TEMPLATES.gateways, SERVICE).origin).toBe("https://management.azure.com");
  });
});

describe("red team: path traversal", () => {
  test("refuses dot-dot, encoded slashes and encoded separators in every path parameter", () => {
    const client = new OrchidClient();
    const hostile = ["../other", "..%2fother", "%2e%2e%2fother", "gw/../../other", "gw%5cother", "gw1%00"];
    for (const value of hostile) {
      expect(() => client.buildUrl(TEMPLATES.gateway, { ...GATEWAY_PARAMS, gatewayId: value })).toThrow(
        "Unsafe path parameter"
      );
    }
    expect(() => client.buildUrl(TEMPLATES.hostname, { ...GATEWAY_PARAMS, hcId: ".." })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("refuses a hostile identifier before any network call is made", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json(GATEWAY);
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await expect(client.gatewayGet({ ...SERVICE, gatewayId: "../../admin" })).rejects.toThrow("Unsafe path parameter");
    expect(calls).toBe(0);
  });
});

describe("red team: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in request payloads", async () => {
    const client = new OrchidClient({ fetch: okFetch });
    const protoBody = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as GatewayContract;
    await expect(client.gatewayCreateOrUpdate({ ...GATEWAY_PARAMS, body: protoBody })).rejects.toThrow(
      "forbidden key __proto__"
    );
    const constructorBody = JSON.parse('{"properties":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(
      client.gatewayCreateOrUpdate({ ...GATEWAY_PARAMS, body: constructorBody as unknown as GatewayContract })
    ).rejects.toThrow("forbidden key constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses prototype-polluting query keys", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.gateways, SERVICE, JSON.parse('{"__proto__":"x"}'))).toThrow(
      "Unsafe query parameter"
    );
    expect(() => client.buildUrl(TEMPLATES.gateways, SERVICE, JSON.parse('{"a b":"x"}'))).toThrow(
      "Unsafe query parameter"
    );
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("refuses polluting keys in MCP tool input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: okFetch }));
    const result = await server.callTool("gateway_create_or_update", {
      ...GATEWAY_PARAMS,
      body: JSON.parse('{"__proto__":{"polluted":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF in header names, header values, If-Match and bearer tokens", async () => {
    expect(() => new OrchidClient({ headers: { "X-Trace\r\nInjected": "1" } })).not.toThrow();
    const client = new OrchidClient({ fetch: okFetch, headers: { "X-Trace\r\nInjected": "1" } });
    await expect(client.gatewayListByService(SERVICE)).rejects.toThrow("Invalid header name");

    const crlfClient = new OrchidClient({ fetch: okFetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(crlfClient.gatewayListByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");

    const ifMatchClient = new OrchidClient({ fetch: okFetch });
    await expect(ifMatchClient.gatewayGet(GATEWAY_PARAMS, { ifMatch: '"a"\r\nX-Injected: 1' })).rejects.toThrow(
      "Invalid CRLF sequence"
    );

    const tokenClient = new OrchidClient({ fetch: okFetch, accessToken: `abc\r\nX-Injected: 1` });
    const error = await tokenClient.gatewayListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Invalid CRLF sequence");
      expect(error.message).not.toContain("X-Injected: 1");
    }
  });

  test("rejects CRLF in MCP ifMatch and filter inputs", () => {
    const gatewayGet = MCP_TOOLS.find((tool) => tool.name === "gateway_get");
    const listTool = MCP_TOOLS.find((tool) => tool.name === "gateway_list_by_service");
    if (!gatewayGet || !listTool) {
      throw new Error("expected MCP tools missing");
    }
    expect(gatewayGet.inputSchema.safeParse({ ...GATEWAY_PARAMS, ifMatch: '"a"\r\nX: 1' }).success).toBe(false);
    expect(listTool.inputSchema.safeParse({ ...SERVICE, filter: "a\r\nSet-Cookie: 1" }).success).toBe(false);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("bounded schema validation rejects oversized text without pathological backtracking", () => {
    const listTool = MCP_TOOLS.find((tool) => tool.name === "gateway_list_by_service");
    const gatewayGet = MCP_TOOLS.find((tool) => tool.name === "gateway_get");
    if (!listTool || !gatewayGet) {
      throw new Error("expected MCP tools missing");
    }
    const started = Date.now();
    expect(listTool.inputSchema.safeParse({ ...SERVICE, filter: "a".repeat(200_000) }).success).toBe(false);
    expect(gatewayGet.inputSchema.safeParse({ ...GATEWAY_PARAMS, serviceName: `${"a-".repeat(100_000)}!` }).success).toBe(
      false
    );
    expect(gatewayGet.inputSchema.safeParse({ ...GATEWAY_PARAMS, apiVersion: "x".repeat(1_000_000) }).success).toBe(
      false
    );
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("refuses deeply nested and oversized request payloads", async () => {
    const client = new OrchidClient({ fetch: okFetch });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 128; i += 1) {
      deep = { child: deep };
    }
    await expect(
      client.gatewayCreateOrUpdate({ ...GATEWAY_PARAMS, body: deep as unknown as GatewayContract })
    ).rejects.toThrow("nesting too deep");

    const wide = { values: new Array(20_000).fill(1) } as unknown as GatewayContract;
    await expect(client.gatewayCreateOrUpdate({ ...GATEWAY_PARAMS, body: wide })).rejects.toThrow("too many nodes");
  });
});

describe("red team: token leakage and refresh races", () => {
  test("never leaks the bearer token in thrown error messages", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.gatewayGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("never leaks the bearer token through an MCP tool error result", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`token ${TOKEN} refused`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, accessToken: TOKEN, maxRetries: 0 }));
    const result = await server.callTool("gateway_get", GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("collapses concurrent OAuth refreshes into a single in-flight token request", async () => {
    let refreshes = 0;
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return json(GATEWAY);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return TOKEN;
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => client.gatewayGet(GATEWAY_PARAMS)));
    expect(refreshes).toBe(1);
    expect(seen).toHaveLength(8);
    expect(seen.every((value) => value === `Bearer ${TOKEN}`)).toBe(true);
  });

  test("a failing refresh is retried by the next call instead of being cached", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      fetch: okFetch,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return TOKEN;
      },
      maxRetries: 0,
    });
    await expect(client.gatewayGet(GATEWAY_PARAMS)).rejects.toThrow("refresh failed");
    await expect(client.gatewayGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(attempts).toBe(2);
  });

  test("MCP output strips control characters coming back from the service", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ properties: { hostname: "a\u0000b" } }), { status: 200 });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    const result = await server.callTool("gateway_hostname_configuration_get", {
      ...GATEWAY_PARAMS,
      hcId: "hc1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text.includes("\u0000")).toBe(false);
  });
});

describe("red team: hardening keeps the happy path intact", () => {
  test("legitimate payloads still reach the wire", async () => {
    let sent: string | undefined;
    const fetchImpl: FetchLike = async (_input, init) => {
      sent = typeof init?.body === "string" ? init.body : undefined;
      return json(GATEWAY);
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    const body: GatewayHostnameConfigurationContract = { properties: { hostname: "gateway.contoso.com" } };
    await client.gatewayHostnameConfigurationCreateOrUpdate({ ...GATEWAY_PARAMS, hcId: "hc1", body });
    expect(JSON.parse(sent ?? "{}")).toEqual(body);
  });
});
