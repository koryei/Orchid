import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike, type QueryValue } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { ENDPOINT_PARAMS, PROFILE_PARAMS } from "./fixtures";

const TOKEN = "super-secret-token-value-123";
const BASE = "https://management.azure.com";

interface Recorded {
  url: URL;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, headers: new Headers(init?.headers) });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function deepArray(depth: number): unknown {
  let value: unknown = "leaf";
  for (let index = 0; index < depth; index += 1) {
    value = [value];
  }
  return value;
}

function deepObject(depth: number): unknown {
  let value: unknown = 1;
  for (let index = 0; index < depth; index += 1) {
    value = { nested: value };
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects non-http base URLs and credentialed origins", () => {
    expect(() => createClient({ baseUrl: "ftp://evil.test" }).buildUrl("/providers/Microsoft.Cdn/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => createClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "Unsafe base URL"
    );
  });

  test("keeps the configured origin when a path parameter tries to override the host", () => {
    const client = createClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "//evil.test" })).toThrow(
      "Unsafe path parameter"
    );
    const url = client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "@evil.test" });
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/subscriptions/%40evil.test");
  });
});

describe("redteam: path traversal", () => {
  test("refuses every traversal encoding before it reaches the URL", () => {
    const client = createClient();
    const attacks = [
      "../other",
      "..%2fother",
      "%2e%2e%2fother",
      "%252e%252e%2fother",
      "..\\other",
      "%2e%2e",
      ".",
      "a/b",
      "a%00b",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: attack })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("encodes benign parameter values instead of dropping them", () => {
    const client = createClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "sub with space" });
    expect(url.pathname).toBe("/subscriptions/sub%20with%20space");
    expect(url.origin).toBe(BASE);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in query parameters", () => {
    const client = createClient();
    const protoQuery = JSON.parse('{"__proto__":"polluted"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", {}, protoQuery)).toThrow("Prototype pollution key rejected");
  });

  test("rejects polluting keys in JSON bodies without touching Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const flat = JSON.parse('{"__proto__":{"polluted":true}}') as { tags?: Record<string, string> };
    await expect(client.profilesUpdate(PROFILE_PARAMS, flat)).rejects.toThrow("Prototype pollution key rejected");
    const nested = JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":true}}}}') as {
      tags?: Record<string, string>;
    };
    await expect(client.profilesUpdate(PROFILE_PARAMS, nested)).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject polluting keys as unknown properties", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Profiles_Get");
    if (!tool) {
      throw new Error("Profiles_Get tool missing");
    }
    const attack = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"g","profileName":"p","__proto__":{"polluted":true}}'
    );
    expect(tool.inputSchema.safeParse(attack).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in constructor headers", () => {
    expect(() => createClient({ headers: { "X-Test": "value\r\nX-Evil: 1" } })).toThrow("Invalid header value");
    expect(() => createClient({ headers: { "Bad Name": "value" } })).toThrow("Invalid header name");
  });

  test("rejects CRLF in the access token before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Evil: 1", maxRetries: 0 });
    await expect(client.profilesGet(PROFILE_PARAMS)).rejects.toThrow("Invalid access token");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in query values", () => {
    const client = createClient();
    expect(() => client.buildUrl("/x", {}, { "api-version": "2019-04-15\r\nX-Evil: 1" })).toThrow(
      "Unsafe query parameter"
    );
  });
});

describe("redteam: denial of service bounds", () => {
  test("rejects deeply nested JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const nested = deepArray(200) as unknown as { tags?: Record<string, string> };
    await expect(client.profilesUpdate(PROFILE_PARAMS, nested)).rejects.toThrow("Payload nesting too deep");
    expect(calls).toHaveLength(0);
  });

  test("MCP name schemas reject oversized strings within a bounded time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Profiles_Get");
    if (!tool) {
      throw new Error("Profiles_Get tool missing");
    }
    const started = Date.now();
    const result = tool.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "g",
      profileName: "a".repeat(200_000),
    });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("MCP server refuses deeply nested input without throwing", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("profiles_get", {
      ...PROFILE_PARAMS,
      profileName: deepObject(2000),
    });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts the access token from transport error messages", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`socket closed while sending ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.profilesGet(PROFILE_PARAMS).catch((reason: unknown) => reason);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(TOKEN)).toBe(false);
    }
  });

  test("does not leak the token through HTTP error messages", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized", message: "denied" }, 401));
    const client = new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.profilesGet(PROFILE_PARAMS).catch((reason: unknown) => reason);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(TOKEN)).toBe(false);
    }
  });

  test("concurrent refreshes never expose the token in a rejection", async () => {
    let refreshes = 0;
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected ${TOKEN}`);
    };
    const client = new OrchidClient({
      fetch: failing,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        return `${TOKEN}-${refreshes}`;
      },
    });
    const results = await Promise.allSettled([
      client.profilesGet(PROFILE_PARAMS),
      client.endpointsGet(ENDPOINT_PARAMS),
      client.profilesListByResourceGroup(PROFILE_PARAMS),
    ]);
    expect(results).toHaveLength(3);
    for (const result of results) {
      expect(result.status).toBe("rejected");
      if (result.status === "rejected") {
        const message = result.reason instanceof Error ? result.reason.message : String(result.reason);
        expect(message.includes(TOKEN)).toBe(false);
      }
    }
  });
});
