import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type Params } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function recorder(handler: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const BASE: Params = { subscriptionId: "sub-1", resourceGroupName: "rg1", loadBalancerName: "lb" };

function failure(value: Promise<unknown>): Promise<Error> {
  return value.then(
    () => {
      throw new Error("attack was not refused");
    },
    (error: unknown) => (error instanceof Error ? error : new Error("unknown failure"))
  );
}

function deepObject(depth: number): unknown {
  let value: unknown = "leaf";
  for (let index = 0; index < depth; index += 1) {
    value = { nested: value };
  }
  return value;
}

describe("red team: SSRF and origin override", () => {
  test("scheme-relative and absolute endpoint paths are refused", () => {
    const client = new OrchidClient({ fetch: recorder(() => json({})).fetch });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow("SSRF blocked");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/subscriptions/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:secret@management.azure.com" }).buildUrl("/a")).toThrow(
      "Credentials are not allowed"
    );
  });

  test("absolute URL in a path parameter cannot retarget the request host", async () => {
    const client = new OrchidClient({ fetch: recorder(() => json({})).fetch });
    const error = await failure(client.loadBalancersGet({ ...BASE, loadBalancerName: "https://evil.example.com/x" }));
    expect(error.message).toBe("Absolute URL blocked in path parameter: loadBalancerName");
  });
});

describe("red team: path traversal", () => {
  test("literal and percent-encoded traversal segments are refused", async () => {
    const client = new OrchidClient({ fetch: recorder(() => json({})).fetch });
    for (const attack of ["../../etc/passwd", "..%2F..%2Fadmin", "%2e%2e%2fsecret", "a/..", "..\\windows"]) {
      const error = await failure(client.loadBalancersGet({ ...BASE, resourceGroupName: attack }));
      expect(error.message).toBe("Path traversal blocked in path parameter: resourceGroupName");
    }
  });

  test("malformed percent-encoding and encoded NUL are refused", async () => {
    const client = new OrchidClient({ fetch: recorder(() => json({})).fetch });
    const broken = await failure(client.loadBalancerProbesGet({ ...BASE, probeName: "%zz" }));
    expect(broken.message).toBe("Malformed percent-encoding in path parameter");
    const nul = await failure(client.loadBalancerProbesGet({ ...BASE, probeName: "%00admin" }));
    expect(nul.message).toBe("Invalid control character in path parameter: probeName");
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ in a JSON body is refused and Object.prototype stays clean", async () => {
    const client = new OrchidClient({ fetch: recorder(() => json({})).fetch });
    const payload = JSON.parse('{"__proto__":{"polluted":"yes"}}') as unknown;
    const error = await failure(client.loadBalancersCreateOrUpdate(BASE, payload as never));
    expect(error.message).toContain("prototype pollution");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype in a query parameter name is refused", () => {
    const client = new OrchidClient({ fetch: recorder(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions/x", { constructor: "1" })).toThrow(
      "Illegal query parameter name: constructor"
    );
  });

  test("MCP handlers reject polluted input before it reaches the SDK", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recorder(() => json({})).fetch }));
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    const result = await server.callTool("load_balancers_list", { ...BASE, ...polluted });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("prototype pollution");
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in custom headers, header names and the access token is refused", async () => {
    const { fetch } = recorder(() => json({}));
    const headerClient = new OrchidClient({ fetch, headers: { "x-test": "ok\r\nSet-Cookie: pwned=1" } });
    const headerError = await failure(headerClient.loadBalancersList(BASE));
    expect(headerError.message).toBe("Invalid CRLF sequence in header value");

    const nameClient = new OrchidClient({ fetch, headers: { "bad name": "value" } });
    const nameError = await failure(nameClient.loadBalancersList(BASE));
    expect(nameError.message).toBe("Invalid header name");

    const tokenClient = new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1" });
    const tokenError = await failure(tokenClient.loadBalancersList(BASE));
    expect(tokenError.message).toBe("Invalid CRLF sequence in header value");
  });
});

describe("red team: ReDoS, oversized and deeply nested payloads", () => {
  test("MCP schemas bound oversized strings and reject 64-level nesting", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recorder(() => json({})).fetch }));
    const oversized = await server.callTool("load_balancers_list", { subscriptionId: "s".repeat(5000) });
    expect(oversized.isError).toBe(true);

    const nested = await server.callTool("load_balancers_create_or_update", {
      ...BASE,
      body: { properties: deepObject(64) },
    });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("Invalid input");
  });

  test("the SDK refuses multi-megabyte strings and excessive nesting", async () => {
    const client = new OrchidClient({ fetch: recorder(() => json({})).fetch });
    const huge = await failure(client.loadBalancersCreateOrUpdate(BASE, { tags: { blob: "x".repeat(2_000_000) } }));
    expect(huge.message).toContain("exceeds limit");
    const deep = await failure(client.loadBalancersCreateOrUpdate(BASE, deepObject(200) as never));
    expect(deep.message).toContain("nesting depth exceeds limit");
  });
});

describe("red team: token leakage and OAuth refresh races", () => {
  test("transport errors never echo the access token", async () => {
    const token = "super-secret-token-123";
    const leakyFetch: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED with Authorization: Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: leakyFetch, accessToken: token, maxRetries: 0 });
    const error = await failure(client.loadBalancersList(BASE));
    expect(error.message).not.toContain(token);
    const apiClient = new OrchidClient({
      fetch: async () => json({ message: `bad token ${token}` }, 401),
      accessToken: token,
      maxRetries: 0,
    });
    const apiError = await failure(apiClient.loadBalancersList(BASE));
    expect(apiError.message).not.toContain(token);
  });

  test("concurrent requests share one stable token and never mutate each other's headers", async () => {
    const token = "race-token-abc";
    const { fetch, calls } = recorder(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: token });
    await Promise.all([
      client.loadBalancersList(BASE),
      client.loadBalancersGet(BASE),
      client.loadBalancerProbesList(BASE),
      client.loadBalancersListAll({ subscriptionId: "sub-1" }),
    ]);
    expect(calls).toHaveLength(4);
    const authValues = calls.map((call) => call.headers.get("Authorization"));
    expect(new Set(authValues)).toEqual(new Set([`Bearer ${token}`]));
    const mcp = createMcpServer(client);
    const failed = await mcp.callTool("load_balancers_get", { ...BASE, loadBalancerName: "x".repeat(600) });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).not.toContain(token);
  });
});
