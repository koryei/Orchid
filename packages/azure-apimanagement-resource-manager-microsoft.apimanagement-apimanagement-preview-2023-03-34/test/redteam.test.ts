import { describe, expect, test } from "bun:test";
import { ApiManagementClient, ApiManagementError, buildUrl } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import {
  MAX_PAYLOAD_DEPTH,
  assertSafeArguments,
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  encodePathParameter,
  redactSecrets,
  redactUrl,
  sanitizePayload,
} from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: { token?: string } = {}): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: "https://management.azure.com",
    token: extra.token ?? "test-token",
    fetch: fetchImpl,
    maxRetries: 0,
    baseDelayMs: 1,
  });
}

const GATEWAY_ROOT =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/gateways";

const SECRET = "super-secret-bearer-token";

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL that embeds attacker credentials to spoof the origin", () => {
    expect(() => assertSafeBaseUrl("https://management.azure.com@evil.example")).toThrow(
      "Base URL must not embed credentials"
    );
  });

  test("rejects loopback, link-local and metadata base URLs", () => {
    for (const host of [
      "http://127.0.0.1:8080",
      "http://localhost:9000",
      "http://169.254.169.254",
      "http://[::1]:5000",
      "http://metadata.google.internal",
    ]) {
      expect(() => assertSafeBaseUrl(host)).toThrow();
    }
  });

  test("rejects non-HTTP protocols and relative base URLs", () => {
    expect(() => buildUrl("file:///etc/passwd", "/gateways")).toThrow("Unsupported protocol");
    expect(() => buildUrl("gopher://management.azure.com", "/gateways")).toThrow("Unsupported protocol");
    expect(() => buildUrl("management.azure.com", "/gateways")).toThrow("not a valid absolute URL");
  });

  test("keeps the resolved origin pinned to the configured management endpoint", () => {
    const url = buildUrl("https://management.azure.com", "/gateways/{gatewayId}", { gatewayId: "gw-1" });
    expect(new URL(url).origin).toBe("https://management.azure.com");
    expect(url.startsWith("https://management.azure.com/gateways/gw-1")).toBe(true);
  });
});

describe("redteam: path traversal in path parameters", () => {
  const hostile = ["../../admin", "..%2f..%2fadmin", "%2e%2e%2fadmin", "a/../../b", "..\\..\\windows", "gw%00"];

  test("encodePathParameter refuses every traversal spelling", () => {
    for (const value of hostile) {
      expect(() => encodePathParameter(value)).toThrow();
    }
  });

  test("the SDK refuses a traversal gatewayId before any request is issued", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    for (const value of hostile) {
      await expect(client.getGateway("sub-1", "rg-1", "svc-1", value)).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("the MCP schema refuses a traversal certificateId", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_certificate_authority");
    expect(tool).toBeDefined();
    const result = tool?.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      gatewayId: "gw-1",
      certificateId: "../secrets",
    });
    expect(result?.success).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizePayload drops __proto__ and constructor.prototype keys", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"ok":1}');
    const clean = sanitizePayload(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("a polluted request body never reaches the wire", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const body = JSON.parse('{"properties":{"__proto__":{"isTrusted":true}},"__proto__":{"id":"forged"}}');
    await client.createOrUpdateCertificateAuthority("sub-1", "rg-1", "svc-1", "gw-1", "cert-1", body);
    const sent = String(calls[0]?.body);
    expect(sent).not.toContain("__proto__");
    expect(sent).not.toContain("forged");
  });

  test("callMcpTool refuses __proto__ in untrusted arguments", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const args = JSON.parse('{"subscriptionId":"sub-1","resourceGroupName":"rg-1","serviceName":"svc-1","gatewayId":"gw-1","__proto__":{"x":1}}');
    await expect(callMcpTool("get_gateway", args, client)).rejects.toThrow("Refusing unsafe MCP argument key");
    expect(calls).toHaveLength(0);
  });

  test("assertSafeArguments rejects constructor and prototype keys", () => {
    expect(() => assertSafeArguments(JSON.parse('{"constructor":{"prototype":{}}}'))).toThrow();
    expect(() => assertSafeArguments(JSON.parse('{"prototype":{"x":1}}'))).toThrow();
    expect(() => assertSafeArguments({ safe: [{ nested: "ok" }] })).not.toThrow();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("assertSafeHeaderValue refuses CR, LF and NUL", () => {
    expect(() => assertSafeHeaderValue("a\r\nX-Injected: 1")).toThrow();
    expect(() => assertSafeHeaderValue("a\nb")).toThrow();
    expect(() => assertSafeHeaderValue("a\u0000b")).toThrow();
    expect(assertSafeHeaderValue("plain-value")).toBe("plain-value");
  });

  test("assertSafeHeaderName refuses names that are not RFC 7230 tokens", () => {
    expect(() => assertSafeHeaderName("X-Evil\r\nInjected")).toThrow();
    expect(() => assertSafeHeaderName("X Space")).toThrow();
    expect(assertSafeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });

  test("the transport refuses a CRLF If-Match header and issues no request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(
      client.deleteGateway("sub-1", "rg-1", "svc-1", "gw-1", "etag\r\nX-Injected: 1")
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("the transport refuses CRLF in a custom header value", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new ApiManagementClient({
      fetch,
      token: "t",
      headers: { "X-Trace": "a\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(client.listGateways("sub-1", "rg-1", "svc-1")).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads in MCP schemas", () => {
  test("rejects an oversized identifier", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_gateway");
    const result = tool?.inputSchema.safeParse({
      subscriptionId: "s".repeat(100_000) + "!",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      gatewayId: "gw-1",
    });
    expect(result?.success).toBe(false);
  });

  test("rejects a deeply nested argument tree without recursing forever", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 8; i++) {
      nested = { child: nested };
    }
    expect(() => assertSafeArguments(nested)).toThrow("maximum supported nesting depth");
  });

  test("rejects a deep body payload at the transport boundary", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 4; i++) {
      deep = { child: deep };
    }
    await expect(
      client.createOrUpdateGateway("sub-1", "rg-1", "svc-1", "gw-1", deep as unknown as { id?: string })
    ).rejects.toThrow("maximum supported nesting depth");
    expect(calls).toHaveLength(0);
  });

  test("a pathological filter string is handled in bounded time", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_gateways");
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      filter: "a".repeat(50_000) + "!",
    });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("an ApiManagementError message never contains the bearer token", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { error: { message: "unauthorized" } }));
    const client = makeClient(fetch, { token: SECRET });
    const err = await client.getGateway("sub-1", "rg-1", "svc-1", "gw-1").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    expect(String((err as Error).message)).not.toContain(SECRET);
    expect(String((err as Error).message)).toContain("HTTP 401");
  });

  test("redactUrl and redactSecrets remove sensitive values", () => {
    const url = redactUrl("https://management.azure.com/gateways?api-version=1&access_token=abc123&sig=zzz");
    expect(url).not.toContain("abc123");
    expect(url).not.toContain("zzz");
    expect(redactSecrets(`prefix ${SECRET} suffix`, SECRET)).toBe("prefix [REDACTED] suffix");
  });

  test("concurrent requests share a single in-flight token refresh", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let refreshCount = 0;
    let release: (value: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      release = resolve;
    });
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        refreshCount += 1;
        return gate;
      },
    });
    const first = client.invalidateDebugCredentials("sub-1", "rg-1", "svc-1", "gw-1");
    const second = client.invalidateDebugCredentials("sub-1", "rg-1", "svc-1", "gw-1");
    release("fresh-token");
    await Promise.all([first, second]);
    expect(refreshCount).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer fresh-token");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("a failed refresh releases the lock so the next request retries", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let attempt = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        attempt += 1;
        if (attempt === 1) throw new Error("refresh failed");
        return "recovered-token";
      },
    });
    await expect(client.listGatewayKeys("sub-1", "rg-1", "svc-1", "gw-1")).rejects.toThrow("refresh failed");
    await client.listGatewayKeys("sub-1", "rg-1", "svc-1", "gw-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
  });
});
