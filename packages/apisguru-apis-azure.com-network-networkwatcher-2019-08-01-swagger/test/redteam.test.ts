import { describe, expect, test } from "bun:test";
import {
  MAX_MCP_INPUT_CHARS,
  MCP_TOOLS,
  OrchidClient,
  createMcpServer,
  encodeSegment,
  parseJsonSafely,
  type FetchLike,
} from "../src/index";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" };

describe("red-team: SSRF and origin override", () => {
  test("authority-looking path overrides cannot move the request host", () => {
    const client = new OrchidClient();
    const attempts = ["//evil.example.com/steal", "https://evil.example.com/steal", "/@evil.example.com/steal", "/\\evil.example.com"];
    for (const attempt of attempts) {
      const url = client.buildUrl(attempt);
      expect(url.host).toBe("management.azure.com");
      expect(url.origin).toBe("https://management.azure.com");
    }
  });

  test("base URLs with embedded credentials, query strings or fragments are rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      "must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com?next=evil" })).toThrow(
      "must not contain a query or fragment"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com#frag" })).toThrow(
      "must not contain a query or fragment"
    );
    expect(() => new OrchidClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("non-HTTP schemes are rejected before dispatch", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/subscriptions/sub")).toThrow("Unsupported protocol");
  });
});

describe("red-team: path traversal", () => {
  test("plain and encoded traversal segments are rejected", () => {
    expect(() => encodeSegment("../other", "subscriptionId")).toThrow("Invalid path parameter");
    expect(() => encodeSegment("%2e%2e%2fother", "subscriptionId")).toThrow("Invalid path parameter");
    expect(() => encodeSegment("%252e%252e%252fother", "subscriptionId")).toThrow("Invalid path parameter");
    expect(() => encodeSegment("a\\b", "subscriptionId")).toThrow("Invalid path parameter");
  });

  test("the client refuses to build a traversing request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.networkWatchersGet({ subscriptionId: "sub", resourceGroupName: "../../admin", networkWatcherName: "nw1" })
    ).rejects.toThrow("Invalid path parameter");
    expect(calls).toHaveLength(0);
  });

  test("MCP path parameters reject traversal before reaching the SDK", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("network_watchers_get", {
      subscriptionId: "sub",
      resourceGroupName: "%2e%2e%2fsecrets",
      networkWatcherName: "nw1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("Invalid input");
  });
});

describe("red-team: prototype pollution", () => {
  test("request bodies carrying __proto__/constructor are rejected before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"tags":{"__proto__":{"polluted":true}}}');
    await expect(client.networkWatchersUpdateTags({ ...PARAMS, body: polluted })).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    const nested = JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(client.networkWatchersUpdateTags({ ...PARAMS, body: nested })).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("query parameter names cannot be prototype keys", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/sub", { ["__proto__"]: "x" })).toThrow(
      "Invalid query parameter name"
    );
    expect(() => client.buildUrl("/subscriptions/sub", { ["constructor"]: "x" })).toThrow(
      "Invalid query parameter name"
    );
  });

  test("response JSON drops prototype keys instead of merging them", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"ok":1}', {
          status: 200,
        })
    );
    const client = new OrchidClient({ fetch });
    const result = (await client.networkWatchersGet(PARAMS)) as Record<string, unknown>;
    expect(result["ok"]).toBe(1);
    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(false);
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(parseJsonSafely('{"__proto__":{"polluted":true}}')).toEqual({});
  });
});

describe("red-team: CRLF and header injection", () => {
  test("CRLF in the bearer token is rejected at construction", () => {
    expect(() => new OrchidClient({ accessToken: "tok\r\nX-Injected: evil" })).toThrow("Invalid CRLF");
    expect(() => new OrchidClient({ accessToken: "tok\nX-Injected: evil" })).toThrow("Invalid CRLF");
  });

  test("CRLF and malformed names in custom headers are rejected", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "value\r\nX-Injected: 1" } })).toThrow("Invalid CRLF");
    expect(() => new OrchidClient({ headers: { "Bad Header": "value" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ headers: { Authorization: "Bearer raw" } })).toThrow(
      "Authorization must be supplied via accessToken"
    );
  });

  test("a CRLF-bearing api-version never reaches the URL", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/sub", { "api-version": "2019-08-01\r\nHost: evil" })).toThrow(
      "Invalid query parameter value"
    );
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("oversized MCP input is rejected without unbounded work", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const huge = "a".repeat(MAX_MCP_INPUT_CHARS + 1024);
    const started = performance.now();
    const result = await server.callTool("network_watchers_list_all", { subscriptionId: huge });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1000);
  });

  test("deeply nested MCP input is rejected by the depth guard", async () => {
    let nested: Record<string, unknown> = { id: "/vm1" };
    for (let i = 0; i < 200; i += 1) {
      nested = { targetVirtualNetwork: nested };
    }
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("network_watchers_get_topology", {
      ...PARAMS,
      body: nested,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("too deep");
  });

  test("adversarial long strings are bounded by strict Zod schemas in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all missing");
    }
    const adversarial = `${"a".repeat(50_000)}${"\n".repeat(1_000)}`;
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({ subscriptionId: adversarial });
    const elapsed = performance.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(500);
    expect(tool.inputSchema.safeParse({ subscriptionId: "sub" }).success).toBe(true);
  });

  test("oversized response bodies are refused", async () => {
    const { fetch } = mockFetch(() => new Response(`{"padding":"${"x".repeat(9 * 1024 * 1024)}"}`, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersGet(PARAMS)).rejects.toThrow("Response body too large");
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  const SECRET = "sup3r-s3cret-token";

  test("the bearer token never appears in error messages or bodies", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: `bad token ${SECRET}` }, 401));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.networkWatchersGet(PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    const body =
      error instanceof Error && "body" in error ? JSON.stringify((error as { body: unknown }).body) : "";
    expect(body).not.toContain(SECRET);
    expect(body).toContain("[redacted]");
  });

  test("concurrent requests share exactly one in-flight token refresh", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, tokenProvider });
    const results = await Promise.all([
      client.networkWatchersList(PARAMS),
      client.packetCapturesList(PARAMS),
      client.networkWatchersListAll({ subscriptionId: "sub" }),
    ]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 triggers a single forced refresh and the retried request succeeds", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "Unauthorized" }, 401) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, tokenProvider, maxRetries: 1 });
    const result = await client.networkWatchersList(PARAMS);
    expect(result).toEqual({ value: [] });
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});
