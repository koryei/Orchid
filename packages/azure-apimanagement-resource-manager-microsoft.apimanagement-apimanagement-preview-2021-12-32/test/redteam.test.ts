import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafeSegment,
  redact,
  serializeBody,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { GATEWAY_PARAMS, GATEWAYS, SERVICE_PARAMS } from "./fixtures";
import { ChaosServer, ok } from "./chaos";

const UNREACHABLE: FetchLike = async () => {
  throw new Error("network must not be reached");
};

function nested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let index = 0; index < depth; index += 1) {
    value = { child: value };
  }
  return value;
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("redteam: SSRF and origin override", () => {
  test("a hostile path parameter cannot move the request to another origin", () => {
    const client = new OrchidClient();
    const templated = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement";
    const url = client.buildUrl(templated, { subscriptionId: "management.azure.com@evil.test" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname.startsWith("/subscriptions/management.azure.com%40evil.test/providers")).toBe(
      true
    );
    expect(() => client.buildUrl(templated, { subscriptionId: "//evil.test" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(templated, { subscriptionId: "https://evil.test" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("non-http base URLs and backslash tricks are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl(
        "/subscriptions/{subscriptionId}",
        { subscriptionId: "..\\..\\evil" }
      )
    ).toThrow("Unsafe path parameter");
  });
});

describe("redteam: path traversal", () => {
  test("raw dot segments are refused for every path parameter", () => {
    expect(() => assertSafeSegment("..")).toThrow("Unsafe path parameter");
    expect(() => assertSafeSegment("../other")).toThrow("Unsafe path parameter");
    expect(() => assertSafeSegment("gw/../../subscriptions")).toThrow("Unsafe path parameter");
  });

  test("percent-encoded traversal and encoded slashes are refused", () => {
    expect(() => assertSafeSegment("%2e%2e")).toThrow("Unsafe path parameter");
    expect(() => assertSafeSegment("%2e%2e%2f")).toThrow("Unsafe path parameter");
    expect(() => assertSafeSegment("..%2F..%2F")).toThrow("Unsafe path parameter");
    expect(() => assertSafeSegment("gw%5C..%5C")).toThrow("Unsafe path parameter");
    expect(() => assertSafeSegment("%2E%2E")).toThrow("Unsafe path parameter");
  });

  test("malformed percent-encoding and control characters are refused", () => {
    expect(() => assertSafeSegment("%E0%A4%A")).toThrow("Malformed percent-encoding");
    expect(() => assertSafeSegment("gw\u0000")).toThrow("Unsafe path parameter");
    expect(() => assertSafeSegment("gw\nX-Injected: 1")).toThrow("Unsafe path parameter");
  });

  test("the client refuses traversal even when the schema layer is bypassed", async () => {
    const client = new OrchidClient({ fetch: UNREACHABLE });
    await expect(client.gatewayGet({ ...GATEWAY_PARAMS, gatewayId: "%2e%2e" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.gatewayGet({ ...GATEWAY_PARAMS, gatewayId: "a/b" })).rejects.toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("a __proto__ key in a request body is rejected before serialisation", () => {
    const polluted = JSON.parse('{"properties":{"__proto__":{"admin":true}}}');
    expect(() => serializeBody(polluted)).toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
  });

  test("constructor.prototype chains are rejected", () => {
    const payload = JSON.parse('{"constructor":{"prototype":{"admin":true}}}');
    expect(() => serializeBody(payload)).toThrow("Prototype pollution key rejected");
    expect(() => serializeBody({ prototype: { admin: true } })).toThrow(
      "Prototype pollution key rejected"
    );
  });

  test("polluting query keys are rejected when building a URL", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "s" }, query)
    ).toThrow("Prototype pollution key rejected");
  });

  test("the MCP layer rejects polluting payloads without touching Object.prototype", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const polluted = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"r","serviceName":"svc","gatewayId":"g","__proto__":{"admin":true}}'
    );
    const result = await mcp.callTool("gateway_get", polluted);
    expect(result.isError).toBe(true);
    expect(server.count).toBe(0);
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value or token is rejected before the request", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const headerClient = new OrchidClient({
      fetch: server.fetch,
      headers: { "X-Trace": "a\r\nX-Injected: 1" },
    });
    await expect(headerClient.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    const tokenClient = new OrchidClient({ fetch: server.fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(server.count).toBe(0);
  });

  test("a header name carrying CRLF or a colon is rejected", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({ fetch: server.fetch, headers: { "X-Evil\r\nInjected": "1" } });
    await expect(client.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid header name");
    const colonClient = new OrchidClient({
      fetch: server.fetch,
      headers: { "X-Evil: Injected": "1" },
    });
    await expect(colonClient.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow(
      "Invalid header name"
    );
    expect(server.count).toBe(0);
  });

  test("CRLF in an If-Match entity tag is rejected", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(
      client.gatewayDelete(GATEWAY_PARAMS, { ifMatch: '"v1"\r\nX-Injected: 1' })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(server.count).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("an oversized MCP string field is rejected quickly by bounded schemas", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const startedAt = Date.now();
    const result = await mcp.callTool("gateway_get", {
      ...GATEWAY_PARAMS,
      gatewayId: `${"a".repeat(200_000)}!`,
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - startedAt).toBeLessThan(1_000);
    expect(server.count).toBe(0);
  });

  test("deeply nested MCP input is rejected instead of exhausting the stack", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("gateway_create_or_update", {
      ...GATEWAY_PARAMS,
      body: nested(400),
    });
    expect(result.isError).toBe(true);
    expect(server.count).toBe(0);
  });

  test("a deeply nested or oversized request body is refused before the network", async () => {
    const client = new OrchidClient({ fetch: UNREACHABLE });
    await expect(
      client.gatewayCreateOrUpdate(GATEWAY_PARAMS, nested(80) as never)
    ).rejects.toThrow("Request body nesting too deep");
    await expect(
      client.gatewayCreateOrUpdate(GATEWAY_PARAMS, {
        properties: { description: "x".repeat(1_100_000) },
      })
    ).rejects.toThrow("Request body too large");
  });

  test("non-finite numbers and unsupported values never reach JSON.stringify", () => {
    expect(() => serializeBody({ properties: { description: Number.POSITIVE_INFINITY } })).toThrow(
      "Non-finite number"
    );
    expect(() => serializeBody({ properties: { description: () => "boom" } })).toThrow(
      "Unsupported value in request body"
    );
    expect(serializeBody({ count: 10n })).toBe('{"count":"10"}');
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("a token echoed by a transport error is redacted", async () => {
    const failing: FetchLike = async () => {
      throw new Error("upstream rejected Bearer super-secret-token for gateway");
    };
    const client = new OrchidClient({
      fetch: failing,
      maxRetries: 0,
      accessToken: "super-secret-token",
    });
    const error = await client.gatewayGet(GATEWAY_PARAMS).catch((reason: unknown) => reason);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("super-secret-token");
      expect(error.message).toContain("[redacted]");
    }
  });

  test("MCP error results never expose the bearer token", async () => {
    const failing: FetchLike = async () => {
      throw new Error("token=super-secret-token expired");
    };
    const mcp = createMcpServer(
      new OrchidClient({ fetch: failing, maxRetries: 0, accessToken: "super-secret-token" })
    );
    const result = await mcp.callTool("gateway_get", GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain("super-secret-token");
  });

  test("redact() keeps ordinary diagnostics readable", () => {
    expect(redact("HTTP 404 for GET /gateways")).toBe("HTTP 404 for GET /gateways");
    expect(redact("Bearer abc.def")).toBe("Bearer [redacted]");
    expect(redact("eyJhbGciOiJIUzI1NiJ9.payload.sig")).toBe("[redacted]");
  });

  test("invalidate during an in-flight refresh never doubles the token fetch", async () => {
    const gate = deferred();
    let refreshes = 0;
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: async () => {
        refreshes += 1;
        const issued = refreshes;
        await gate.promise;
        return `secret-token-${issued}`;
      },
    });
    const first = client.gatewayGet(GATEWAY_PARAMS);
    client.tokenProvider?.invalidate();
    const second = client.gatewayGet(GATEWAY_PARAMS);
    const third = client.gatewayGet(GATEWAY_PARAMS);
    gate.resolve();
    await Promise.all([first, second, third]);
    expect(refreshes).toBe(1);
    expect(server.count).toBe(3);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer secret-token-1");
    }
  });
});
