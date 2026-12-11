import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafePayload,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, assertSafeInput, createMcpServer, redact } from "../src/mcp";
import { CIRCUIT, CIRCUIT_NAME, CIRCUIT_PATH, RESOURCE_GROUP, SUB_ID } from "./fixtures";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function countingFetch(): { fetch: FetchLike; calls: { url: URL; headers: Headers }[] } {
  const calls: { url: URL; headers: Headers }[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: new URL(String(input)), headers: new Headers(init?.headers) });
    return json(CIRCUIT);
  };
  return { fetch: fetchImpl, calls };
}

const CIRCUIT_PARAMS = { resourceGroupName: RESOURCE_GROUP, circuitName: CIRCUIT_NAME } as const;
const SECRET = "super-secret-bearer-value";

describe("redteam: SSRF and origin override", () => {
  test("refuses userinfo in the base URL and keeps the configured origin", () => {
    const evil = new OrchidClient({ baseUrl: "https://management.azure.com@evil.test", subscriptionId: SUB_ID });
    expect(() => evil.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network")).toThrow(
      "Credentials in base URL"
    );
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("refuses non-http protocols and authority-style path parameters", () => {
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd", subscriptionId: SUB_ID });
    expect(() => fileClient.buildUrl("/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/x/{subscriptionId}", { subscriptionId: "//evil.test/steal" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/x/{subscriptionId}", { subscriptionId: "https://evil.test" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("redteam: path traversal", () => {
  test("blocks dot-dot, encoded dot-dot, encoded slashes and backslashes", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const attacks = ["../other", "..%2fother", "%2e%2e%2fother", "a%2Fb", "a\\b", "%2e%2e", "a%00b"];
    for (const attack of attacks) {
      expect(() => client.buildUrl("/x/{subscriptionId}", { subscriptionId: attack })).toThrow(
        "Unsafe path parameter"
      );
    }
    const safe = client.buildUrl("/x/{subscriptionId}", { subscriptionId: "sub-1.2_3" });
    expect(safe.pathname).toBe("/x/sub-1.2_3");
  });

  test("rejects malformed percent-encoding instead of passing it through", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/x/{subscriptionId}", { subscriptionId: "%zz" })).toThrow(
      "Malformed path parameter encoding"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype payloads without polluting Object.prototype", () => {
    const protoPayload = JSON.parse('{"__proto__":{"polluted":"yes"}}');
    expect(() => assertSafePayload(protoPayload)).toThrow("Refusing to send payload");
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":"yes"}}}');
    expect(() => assertSafePayload(ctorPayload)).toThrow("Refusing to send payload");
    const nested = JSON.parse('{"tags":{"safe":"ok"},"properties":{"peerings":[{"__proto__":{"x":1}}]}}');
    expect(() => assertSafePayload(nested)).toThrow("Refusing to send payload");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    assertSafePayload({ tags: { env: "prod" } });
  });

  test("refuses dangerous query keys and never sends a polluting body", async () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() =>
      client.buildUrl("/x", {}, JSON.parse('{"__proto__":"x"}') as Record<string, string>)
    ).toThrow("Unsafe query parameter");
    let called = 0;
    const fetchImpl: FetchLike = async () => {
      called += 1;
      return json(CIRCUIT);
    };
    const guarded = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    const body = JSON.parse('{"__proto__":{"polluted":"yes"}}') as typeof CIRCUIT;
    await expect(guarded.createOrUpdateCircuit(CIRCUIT_PARAMS, body)).rejects.toThrow("Refusing to send payload");
    expect(called).toBe(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in custom headers, header names and the bearer token", async () => {
    const client = new OrchidClient({
      fetch: countingFetch().fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(client.getCircuit(CIRCUIT_PARAMS)).rejects.toThrow("CRLF in header value");
    const nameAttack = new OrchidClient({
      fetch: countingFetch().fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Bad\r\nX-Injected": "1" },
    });
    await expect(nameAttack.getCircuit(CIRCUIT_PARAMS)).rejects.toThrow("CRLF in header value");
    const tokenAttack = new OrchidClient({
      fetch: countingFetch().fetch,
      subscriptionId: SUB_ID,
      accessToken: "abc\r\nX-Injected: 1",
    });
    await expect(tokenAttack.getCircuit(CIRCUIT_PARAMS)).rejects.toThrow("CRLF in header value");
  });
});

describe("redteam: ReDoS and oversized MCP input", () => {
  test("bounded schemas reject oversized strings quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "express_route_circuits_get");
    if (!tool) throw new Error("tool missing");
    const started = Date.now();
    const result = tool.inputSchema.safeParse({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: "a-".repeat(150_000),
    });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("deeply nested and oversized payloads are refused before Zod walks them", async () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(assertSafeInput(deep)).toBe("Input nesting too deep");
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB_ID }));
    const denied = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT_NAME,
      extra: deep,
    });
    expect(denied.isError).toBe(true);
    expect(denied.content[0]?.text).toContain("nesting too deep");
    const polluted = await server.callTool(
      "express_route_circuits_get",
      JSON.parse('{"subscriptionId":"subid","resourceGroupName":"rg1","circuitName":"c","__proto__":{"x":1}}')
    );
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("Unsafe key");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const client = new OrchidClient({
      fetch: async () => json({ message: "denied" }, 401),
      subscriptionId: SUB_ID,
      accessToken: SECRET,
      maxRetries: 0,
    });
    const error = await client.getCircuit(CIRCUIT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("HTTP 401");
    expect(message).not.toContain(SECRET);
    expect(redact(`Bearer ${SECRET}`)).not.toContain(SECRET);
    expect(redact(`sharedKey=${SECRET}`)).not.toContain(SECRET);
    const server = createMcpServer(client);
    const result = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });

  test("concurrent requests share exactly one OAuth refresh", async () => {
    const { fetch, calls } = countingFetch();
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "shared-token";
      },
    });
    await Promise.all([
      client.getCircuit(CIRCUIT_PARAMS),
      client.getCircuit(CIRCUIT_PARAMS),
      client.getCircuit(CIRCUIT_PARAMS),
      client.getCircuit(CIRCUIT_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer shared-token")).toBe(true);
    expect(calls[0]?.url.pathname).toBe(CIRCUIT_PATH);
  });

  test("a failing refresh is reported without echoing the token", async () => {
    const client = createClient({
      fetch: countingFetch().fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        throw new Error(`refresh rejected for ${SECRET}`);
      },
      maxRetries: 0,
    });
    const error = await client.getCircuit(CIRCUIT_PARAMS).catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).toBe("Access token refresh failed");
    expect(message).not.toContain(SECRET);
  });
});
