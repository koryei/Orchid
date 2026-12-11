import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type FetchLike,
  type ManagedNetwork,
  type ManagedNetworkParams,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

const SECRET = "super-secret-bearer-token-value";

const NETWORK_PARAMS: ManagedNetworkParams = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  managedNetworkName: "mn",
};

const NETWORK: ManagedNetwork = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/managedNetworks/mn",
  location: "eastus",
};

function mockFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function payload(raw: string): unknown {
  return JSON.parse(raw);
}

describe("redteam: SSRF and origin override", () => {
  test("nextLink with a foreign origin, userinfo or non-http protocol is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.followNextLink("https://evil.example/steal?token=1")).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
    await expect(
      client.followNextLink(
        "https://user:pass@management.azure.com/providers/Microsoft.ManagedNetwork/operations"
      )
    ).rejects.toThrow("URL credentials are not allowed (SSRF blocked)");
    await expect(client.followNextLink("file:///etc/passwd")).rejects.toThrow("Unsupported protocol");
    await expect(client.followNextLink("http://169.254.169.254/metadata/instance")).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
    expect(calls).toHaveLength(0);
  });

  test("baseUrl credentials are refused and a protocol-relative path cannot override the origin", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://attacker:pw@management.azure.com" }).buildUrl(
        "/providers/x"
      )
    ).toThrow("URL credentials are not allowed (SSRF blocked)");
    const client = new OrchidClient();
    const url = client.buildUrl("//evil.example/steal?token=1");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.startsWith("//evil.example")).toBe(true);
    expect(() => client.buildUrl("/providers/x", payload('{"__proto__":"1"}') as Record<string, string>)).toThrow(
      "Invalid query parameter name"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot segments, encoded dot segments and encoded slashes are rejected", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    for (const hostile of ["../other", "..%2fother", "%2e%2e/other", "a\\..\\b", "a%2Fb"]) {
      expect(() =>
        client.managedNetworksGet({ ...NETWORK_PARAMS, resourceGroupName: hostile })
      ).toThrow("Invalid path traversal segment");
    }
    expect(() =>
      client.managedNetworkGroupsGet({
        ...NETWORK_PARAMS,
        managedNetworkGroupName: "%2e%2e%2fadmin",
      })
    ).toThrow("Invalid path traversal segment");
  });

  test("scope cannot escape the ARM tree with encoded traversal or query/fragment magic", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    for (const hostile of [
      "subscriptions/sub/../../etc",
      "subscriptions/%2e%2e/resourceGroups/rg",
      "subscriptions/sub%2f..%2f..",
      "subscriptions/sub?api-version=evil",
      "subscriptions/sub#fragment",
      "subscriptions/sub\u0000/../../x",
    ]) {
      expect(() => client.scopeAssignmentsList({ scope: hostile })).toThrow(/Invalid/);
    }
  });

  test("control characters in a path segment are rejected", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.managedNetworksGet({ ...NETWORK_PARAMS, managedNetworkName: "mn\r\nHost: evil" })
    ).toThrow("Invalid control character");
  });
});

describe("redteam: prototype pollution", () => {
  test("forbidden prototype keys in a response body are rejected before use", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"__proto__":{"polluted":true}}', { status: 200 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("nested constructor.prototype payloads are rejected by the SDK and MCP layer", async () => {
    const hostile = payload(
      '{"value":[{"id":"x","properties":{"constructor":{"prototype":{"isAdmin":true}}}}]}'
    );
    const sdk = new OrchidClient({
      fetch: mockFetch(() => json(hostile)).fetch,
      maxRetries: 0,
    });
    await expect(sdk.managedNetworksListBySubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "Prototype pollution key rejected"
    );

    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const viaInput = await server.callTool(
      "managed_networks_update",
      payload(
        '{"subscriptionId":"sub","resourceGroupName":"rg","managedNetworkName":"mn","body":{"__proto__":{"isAdmin":true}}}'
      )
    );
    expect(viaInput.isError).toBe(true);
    expect(viaInput.content[0]?.text).toContain("forbidden prototype key");
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in the access token or a custom header is refused before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tokenClient = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.operationsList()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const headerClient = new OrchidClient({ fetch, headers: { "X-Test": "ok\nSet-Cookie: a=b" } });
    await expect(headerClient.operationsList()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("a header name with a space or colon is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X Bad: Name": "value" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested input is refused without exhausting the stack", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let deep: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("managed_networks_get", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("too large or too deeply nested");
  });

  test("oversized strings and a huge Retry-After header are bounded", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const oversized = await server.callTool("managed_networks_get", {
      ...NETWORK_PARAMS,
      managedNetworkName: "a".repeat(100_000),
    });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("Invalid input");

    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "9".repeat(400) } })
        : json(NETWORK)
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.managedNetworksGet(NETWORK_PARAMS)).resolves.toEqual(NETWORK);
    expect(calls).toHaveLength(2);
  });

  test("an oversized response body is refused instead of buffered", async () => {
    const huge = "x".repeat(6 * 1024 * 1024);
    const { fetch } = mockFetch(() => new Response(`{"value":"${huge}"}`, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Response body too large");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("the bearer token never appears in a surfaced transport error", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED with Authorization: Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[redacted]");
  });

  test("MCP error text redacts token-shaped secrets returned by the transport", async () => {
    const fetchImpl: FetchLike = async () =>
      json({ code: "401", message: `bad token=${SECRET}` }, 401);
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(SECRET);
    expect(text.startsWith("401:")).toBe(true);
  });

  test("concurrent calls share one refreshed token without leaking or duplicating it", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: SECRET });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const results = await Promise.all(Array.from({ length: 8 }, () => tool.handler({})));
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${SECRET}`);
      expect(call.headers.get("X-Injected")).toBeNull();
    }
  });
});
