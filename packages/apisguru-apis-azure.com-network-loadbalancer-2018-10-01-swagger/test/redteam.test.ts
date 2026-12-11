import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const PARAMS = { subscriptionId: "sub-1", resourceGroupName: "rg1", loadBalancerName: "lb1" };
const SECRET = "super-secret-token-value";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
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

function tool(name: string) {
  const entry = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!entry) {
    throw new Error(`missing tool ${name}`);
  }
  return entry;
}

describe("red-team: SSRF and origin override", () => {
  test("a hostile path parameter can never retarget the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.loadBalancersList({
      subscriptionId: "https://evil.example",
      resourceGroupName: "rg@evil.example",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname.startsWith("/subscriptions/https%3A%2F%2Fevil.example/resourceGroups/")).toBe(true);
    expect(url.pathname).not.toContain("//evil.example");
  });

  test("non-HTTP base URLs and traversal-shaped paths are refused", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => httpClient.buildUrl("/subscriptions/../../metadata")).toThrow(
      "Illegal path rejected"
    );
    expect(() => httpClient.buildUrl("/subscriptions/x\r\nHost: evil.example")).toThrow(
      "Illegal path rejected"
    );
  });
});

describe("red-team: path traversal", () => {
  test("dot-dot segments in path parameters are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.loadBalancersList({ subscriptionId: "sub-1", resourceGroupName: "../../admin" })
    ).rejects.toThrow("Path traversal rejected");
    await expect(
      client.probesGet({ ...PARAMS, probeName: "..%2f..%2fsecrets" })
    ).rejects.toThrow("Path traversal rejected");
    expect(calls).toHaveLength(0);
  });

  test("encoded slashes are double-encoded so no extra path segment appears", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.probesGet({ ...PARAMS, probeName: "a%2Fb%2Fc" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/probes/a%252Fb%252Fc")).toBe(true);
    expect(pathname.split("/")).toHaveLength(11);
    await expect(client.probesGet({ ...PARAMS, probeName: "a%5Cb" })).rejects.toThrow(
      "Path traversal rejected"
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("polluting keys in a request body are refused before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "ok" }));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"polluted":"yes"}}') as Record<string, unknown>;
    await expect(
      client.loadBalancersCreateOrUpdate({ ...PARAMS, body: hostile })
    ).rejects.toThrow("Unsafe object key rejected");
    const nested = JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":"yes"}}}}');
    await expect(
      client.loadBalancersUpdateTags({ ...PARAMS, body: nested })
    ).rejects.toThrow("Unsafe object key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("the MCP tool refuses polluting input and leaves no prototype behind", async () => {
    const hostile = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"rg","loadBalancerName":"lb","body":{"__proto__":{"polluted":"yes"}}}'
    );
    const result = await tool("load_balancers_create_or_update").handler(hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("CRLF in custom headers, header names and the bearer token is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const injectedHeader = new OrchidClient({
      fetch,
      headers: { "X-Trace": "ok\r\nSet-Cookie: session=evil" },
    });
    await expect(injectedHeader.loadBalancersList(PARAMS)).rejects.toThrow(
      "Invalid control character in header value"
    );
    const injectedName = new OrchidClient({ fetch, headers: { "Bad Name": "value" } });
    await expect(injectedName.loadBalancersList(PARAMS)).rejects.toThrow("Invalid header name");
    const injectedToken = new OrchidClient({ fetch, accessToken: `${SECRET}\r\nX-Admin: 1` });
    await expect(injectedToken.loadBalancersList(PARAMS)).rejects.toThrow(
      "Invalid control character in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("CRLF in query parameters is refused", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.buildUrl("/subscriptions/x", { "api-version": "2018-10-01\r\nX-Admin: 1" })
    ).toThrow("Illegal control character in query parameter");
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("oversized identifiers are rejected quickly by the bounded Zod schemas", async () => {
    const started = performance.now();
    const result = await tool("load_balancers_list").handler({
      subscriptionId: "a".repeat(200_000),
      resourceGroupName: "rg",
    });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(elapsed).toBeLessThan(2_000);
  });

  test("deeply nested and oversized MCP payloads are refused before parsing", async () => {
    let deep: Record<string, unknown> = { value: 1 };
    for (let index = 0; index < 40; index += 1) {
      deep = { nested: deep };
    }
    const nested = await tool("load_balancers_list").handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      loadBalancerName: "lb",
      extra: deep,
    });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("too deep");

    const huge = await tool("load_balancers_update_tags").handler({
      ...PARAMS,
      body: { tags: { big: "x".repeat(300_000) } },
    });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text).toContain("too large");
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("the access token never appears in client error messages", async () => {
    const leakyFetch: FetchLike = async () => {
      throw new Error(`upstream rejected credential ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: leakyFetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.loadBalancersList(PARAMS).catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[REDACTED]");
  });

  test("bearer credentials are redacted from MCP tool error results", async () => {
    const leakyFetch: FetchLike = async () => {
      throw new Error("gateway said Bearer abc.def.ghi is invalid");
    };
    const server = createMcpServer(new OrchidClient({ fetch: leakyFetch, maxRetries: 0 }));
    const result = await server.callTool("load_balancers_list", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("abc.def.ghi");
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent requests share exactly one OAuth token refresh", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    let release: ((value: string) => void) | undefined;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        refreshes += 1;
        return new Promise<string>((resolve) => {
          release = resolve;
        });
      },
    });
    const pending = Array.from({ length: 8 }, () => client.loadBalancersList(PARAMS));
    expect(refreshes).toBe(1);
    release?.("rotated-token");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
  });
});
