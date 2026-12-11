import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type LoadBalancer, type QueryValue } from "../src/client";
import { MAX_PAYLOAD_NODES, assertSafePayload, sanitizePathParam } from "../src/security";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { LB, LB_NAME, RESOURCE_GROUP, SUB_ID } from "./fixtures";

const LB_PARAMS = { resourceGroupName: RESOURCE_GROUP, loadBalancerName: LB_NAME } as const;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const okFetch: FetchLike = async () => json(LB);

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let level = 0; level < depth; level += 1) {
    node = { child: node };
  }
  return node;
}

describe("red team: SSRF and origin override", () => {
  test("host-looking path segments never change the request origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("//evil.test/steal");
    expect(url.host).toBe("management.azure.com");
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("dot-segments cannot climb out of the configured base path", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/proxy", subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/../../evil.test/steal")).toThrow("URL path escape blocked");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("a fully qualified URL inside a path parameter is refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "https://evil.test" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("red team: path traversal", () => {
  test("raw, encoded, double encoded and backslash traversal are all refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const attacks = ["../other", "..%2f..", "%2e%2e", "%252e%252e", "..\\windows", "a%2Fb"];
    for (const attack of attacks) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: attack })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("control characters and oversized values are refused, safe values are encoded", () => {
    expect(() => sanitizePathParam("abc\u0000def")).toThrow("Invalid control character");
    expect(() => sanitizePathParam("a".repeat(600))).toThrow("Path parameter too long");
    expect(sanitizePathParam("west us 1")).toBe("west%20us%201");
  });
});

describe("red team: prototype pollution", () => {
  test("polluting keys in a JSON payload are rejected before serialisation", async () => {
    expect(() => assertSafePayload(JSON.parse('{"__proto__":{"isAdmin":true}}'))).toThrow("Unsafe payload key");
    expect(() => assertSafePayload(JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}'))).toThrow(
      "Unsafe payload key"
    );
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();

    const client = new OrchidClient({ fetch: okFetch, subscriptionId: SUB_ID });
    const body = JSON.parse('{"location":"westus","__proto__":{"polluted":true}}') as unknown as LoadBalancer;
    await expect(client.createOrUpdateLoadBalancer(LB_PARAMS, body)).rejects.toThrow("Unsafe payload key");
  });

  test("polluting query keys and MCP tag keys are rejected", async () => {
    const client = new OrchidClient({ fetch: okFetch, subscriptionId: SUB_ID });
    const query = JSON.parse('{"__proto__":"1"}') as unknown as Record<string, QueryValue>;
    expect(() => client.buildUrl("/probes", {}, query)).toThrow("Unsafe query parameter");

    const server = createMcpServer(client);
    const tags = JSON.parse('{"__proto__":"owned"}') as unknown as Record<string, string>;
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, loadBalancerName: LB_NAME };
    const result = await server.callTool("load_balancers_update_tags", { ...base, tags });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unsafe key");
  });
});

describe("red team: CRLF and header injection", () => {
  test("header names and values carrying CRLF, controls or polluting keys are refused", () => {
    expect(() => new OrchidClient({ headers: { "X-Test": "a\r\nX-Injected: 1" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new OrchidClient({ headers: { "X-Test": "a\u0000b" } })).toThrow("Invalid control character");
    expect(() => new OrchidClient({ headers: { "Bad Name": "v" } })).toThrow("Invalid header name");
    const headers = JSON.parse('{"__proto__":"v"}') as unknown as Record<string, string>;
    expect(() => new OrchidClient({ headers })).toThrow("Invalid header name");
  });

  test("a bearer token containing CRLF never reaches the transport", async () => {
    let called = 0;
    const fetchImpl: FetchLike = async () => {
      called += 1;
      return json(LB);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: SUB_ID,
      accessToken: "token\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(client.getLoadBalancer(LB_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(called).toBe(0);
  });
});

describe("red team: ReDoS, oversized payloads and deep nesting", () => {
  test("payload nesting, huge strings and node floods are bounded", async () => {
    expect(() => assertSafePayload(nested(200))).toThrow("Payload nesting too deep");
    expect(() => assertSafePayload({ note: "a".repeat(1_000_001) })).toThrow("Payload string too long");
    const flood = Array.from({ length: MAX_PAYLOAD_NODES + 10 }, () => ({ id: "x" }));
    expect(() => assertSafePayload({ value: flood })).toThrow("Payload too large");

    const client = new OrchidClient({ fetch: okFetch, subscriptionId: SUB_ID });
    const body = nested(200) as unknown as LoadBalancer;
    await expect(client.createOrUpdateLoadBalancer(LB_PARAMS, body)).rejects.toThrow("Payload nesting too deep");
  });

  test("MCP schemas reject pathological regex input quickly and bound deep input", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: okFetch, subscriptionId: SUB_ID }));
    const get = tools.find((tool) => tool.name === "load_balancers_get");
    if (!get) {
      throw new Error("load_balancers_get tool missing");
    }
    const started = performance.now();
    const result = get.inputSchema.safeParse({
      subscriptionId: SUB_ID,
      resourceGroupName: "(".repeat(200),
      loadBalancerName: LB_NAME,
    });
    expect(result.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(250);

    const server = createMcpServer(new OrchidClient({ fetch: okFetch, subscriptionId: SUB_ID }));
    const deep = await server.callTool("load_balancers_get", nested(60));
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toBe("Input nesting too deep");
  });
});

describe("red team: token leakage and refresh race", () => {
  test("transport errors never echo the access token", async () => {
    const secret = "super-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${secret}`);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: SUB_ID,
      accessToken: secret,
      maxRetries: 0,
    });
    const error = await client.getLoadBalancer(LB_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[REDACTED]");
  });

  test("concurrent requests share exactly one OAuth refresh", async () => {
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: okFetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.getLoadBalancer(LB_PARAMS),
      client.getLoadBalancer(LB_PARAMS),
      client.getLoadBalancer(LB_PARAMS),
      client.getLoadBalancer(LB_PARAMS),
      client.getLoadBalancer(LB_PARAMS),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
  });
});
