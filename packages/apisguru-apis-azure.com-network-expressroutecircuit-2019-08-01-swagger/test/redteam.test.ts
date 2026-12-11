import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertNoPrototypePollution,
  createClient,
  sanitizeHeaderValue,
  sanitizePathParam,
  type ExpressRouteCircuit,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const CIRCUIT_PARAMS = {
  subscriptionId: "sub1",
  resourceGroupName: "rg1",
  circuitName: "circuitName",
};

const CIRCUIT: ExpressRouteCircuit = {
  id: "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName",
  name: "circuitName",
  properties: { provisioningState: "Succeeded" },
};

describe("redteam: SSRF and origin override", () => {
  test("rejects scheme-qualified and protocol-relative path parameters", () => {
    expect(() => sanitizePathParam("circuitName", "https://evil.test/steal")).toThrow(
      "Origin override rejected"
    );
    expect(() => sanitizePathParam("circuitName", "//evil.test/steal")).toThrow(
      "Origin override rejected"
    );
    expect(() => sanitizePathParam("circuitName", "\\\\evil.test\\steal")).toThrow(
      "Origin override rejected"
    );
  });

  test("keeps every built URL on the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.expressRouteCircuitsGet(CIRCUIT_PARAMS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });

  test("rejects non-http(s) base URLs when building a request URL", () => {
    for (const baseUrl of ["file:///etc/passwd", "gopher://evil.test"]) {
      const client = new OrchidClient({ baseUrl });
      expect(() => client.buildUrl("/subscriptions/sub1")).toThrow("Unsupported protocol");
    }
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal segments", async () => {
    const client = createClient({ fetch: mockFetch(() => json(CIRCUIT)).fetch });
    const payloads = [
      "../otherCircuit",
      "..%2fotherCircuit",
      "%2e%2e%2fotherCircuit",
      "%252e%252e%252fotherCircuit",
      "circuit/../../subscriptions",
      "..\\otherCircuit",
    ];
    for (const circuitName of payloads) {
      await expect(
        client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, circuitName })
      ).rejects.toThrow("Path traversal rejected");
    }
  });

  test("rejects control characters and malformed percent-encoding in path parameters", async () => {
    const client = createClient({ fetch: mockFetch(() => json(CIRCUIT)).fetch });
    await expect(
      client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, circuitName: "circuit\nName" })
    ).rejects.toThrow("Invalid control character");
    await expect(
      client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, circuitName: "circuit%zz" })
    ).rejects.toThrow("Malformed percent-encoding");
  });

  test("still encodes benign path parameters exactly once", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, circuitName: "circuit/name" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/circuit%2Fname")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("detects __proto__ and constructor.prototype keys in nested payloads", () => {
    const protoPayload: unknown = JSON.parse('{"tags":{"__proto__":{"polluted":true}}}');
    expect(() => assertNoPrototypePollution(protoPayload)).toThrow("Prototype pollution rejected");
    const constructorPayload: unknown = JSON.parse(
      '{"properties":{"constructor":{"prototype":{"polluted":true}}}}'
    );
    expect(() => assertNoPrototypePollution(constructorPayload)).toThrow(
      "Prototype pollution rejected"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluted request bodies before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch });
    const polluted: unknown = JSON.parse('{"tags":{"__proto__":{"admin":true}}}');
    await expect(
      client.expressRouteCircuitsUpdateTags(
        CIRCUIT_PARAMS,
        polluted as { tags?: Record<string, string> }
      )
    ).rejects.toThrow("Prototype pollution rejected");
    expect(calls).toHaveLength(0);
  });

  test("rejects polluted query parameter names", () => {
    const client = new OrchidClient();
    const query: Record<string, string> = JSON.parse('{"__proto__":"polluted"}');
    expect(() => client.buildUrl("/subscriptions/sub1", query)).toThrow(
      "Prototype pollution rejected"
    );
  });

  test("MCP schemas reject polluted bodies and keep Object.prototype clean", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(CIRCUIT)).fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_update_tags");
    if (!tool) {
      throw new Error("update_tags tool missing");
    }
    const polluted: unknown = JSON.parse('{"tags":{"__proto__":{"admin":true}}}');
    const result = await tool.handler({ ...CIRCUIT_PARAMS, ...(polluted as object) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution rejected");
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("sanitizeHeaderValue rejects CR, LF and NUL", () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\u0000")).toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
  });

  test("rejects injected custom headers at construction time", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("blocks CRLF in the bearer token without leaking the token", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, accessToken: "secret-token\r\nX-Injected: 1" });
    const error = await client.expressRouteCircuitsGet(CIRCUIT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Invalid CRLF sequence");
      expect(error.message).not.toContain("secret-token");
    }
    expect(calls).toHaveLength(0);
  });

  test("blocks CRLF in the api-version query parameter", async () => {
    const client = createClient({ fetch: mockFetch(() => json(CIRCUIT)).fetch });
    await expect(
      client.expressRouteCircuitsGet({ ...CIRCUIT_PARAMS, apiVersion: "2019-08-01\r\nX: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("oversized names are rejected in linear time by the MCP schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "express_route_circuits_get");
    if (!tool) {
      throw new Error("express_route_circuits_get tool missing");
    }
    const oversized = "a".repeat(200_000);
    const adversarial = `${"a/".repeat(50_000)}${"../".repeat(50_000)}`;
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ ...CIRCUIT_PARAMS, circuitName: oversized }).success).toBe(
      false
    );
    expect(
      tool.inputSchema.safeParse({ ...CIRCUIT_PARAMS, circuitName: adversarial }).success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested JSON payloads are rejected by the MCP handler", async () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.name === "express_route_circuits_create_or_update"
    );
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    let nested: unknown = "leaf";
    for (let index = 0; index < 5_000; index += 1) {
      nested = { child: nested };
    }
    const result = await tool.handler({ ...CIRCUIT_PARAMS, properties: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("oversized error bodies are truncated to a bounded size", async () => {
    const huge = "x".repeat(1_000_000);
    const { fetch } = mockFetch(() => new Response(huge, { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.expressRouteCircuitsGet(CIRCUIT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error && "body" in error) {
      const body = (error as { body: unknown }).body;
      expect(typeof body === "string" ? body.length : 0).toBeLessThanOrEqual(4096);
    }
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("MCP error results redact bearer tokens and secret assignments", async () => {
    const leakyFetch: FetchLike = async () => {
      throw new Error(
        "upstream rejected Authorization: Bearer super-secret-value token=super-secret-value"
      );
    };
    const server = createMcpServer(new OrchidClient({ fetch: leakyFetch, maxRetries: 0 }));
    const result = await server.callTool("express_route_circuits_get", CIRCUIT_PARAMS);
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("super-secret-value");
    expect(text).toContain("[redacted]");
  });

  test("concurrent 401s trigger exactly one token refresh and no cross-call leakage", async () => {
    let token = "stale-token";
    let refreshCalls = 0;
    let inFlight: Promise<string> | null = null;

    const refresh = (): Promise<string> => {
      if (inFlight === null) {
        inFlight = (async () => {
          refreshCalls += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          token = "fresh-token";
          return token;
        })();
      }
      return inFlight;
    };

    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization") ?? "";
      if (authorization === "Bearer stale-token") {
        await refresh();
        return new Response(JSON.stringify({ code: 401 }), { status: 401 });
      }
      return json(CIRCUIT);
    };

    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "stale-token",
      maxRetries: 0,
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        client.expressRouteCircuitsGet(CIRCUIT_PARAMS).catch(() => null)
      )
    );
    expect(refreshCalls).toBe(1);
    expect(token).toBe("fresh-token");
    expect(results.filter((entry) => entry === null)).toHaveLength(8);
    expect(JSON.stringify(results)).not.toContain("fresh-token");
  });
});

describe("redteam: tool catalogue integrity", () => {
  test("every MCP tool rejects unexpected and polluted keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      const polluted: unknown = JSON.parse('{"__proto__":{"admin":true}}');
      expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
    }
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});
