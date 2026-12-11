import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  DEFAULT_MAX_DEPTH,
  FORBIDDEN_KEYS,
  assertSafeBaseUrl,
  assertSafeStructure,
  inspectStructure,
  redactSecrets,
  safeHeader,
  safePathValue,
} from "../src/security";

const SUBSCRIPTION = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const RESOURCE_GROUP = "testResourceGroup";
const WILDCARD = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/customApis";
const SECRET = "super-secret-token-value";

interface Recorded {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
}

function recordingFetch(reply: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ method: init?.method ?? "GET", url, headers: new Headers(init?.headers) });
    return reply();
  };
  return { fetch: fetchImpl, calls };
}

function okClient(fetchImpl: FetchLike): OrchidClient {
  return new OrchidClient({ bearerToken: SECRET, fetch: fetchImpl, maxRetries: 0 });
}

/** Build a nested object of the requested depth without recursion in the test itself. */
function deepObject(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let level = 0; level < depth; level += 1) {
    const next: Record<string, unknown> = {};
    cursor["child"] = next;
    cursor = next;
  }
  return root;
}

describe("redteam: SSRF / origin override", () => {
  test("rejects scheme-relative and absolute-URL path parameters", () => {
    const client = okClient(recordingFetch(() => new Response("{}")).fetch);
    const hostile = [
      "//evil.example.com",
      "https://evil.example.com",
      "http:evil.example.com",
      "/\\evil.example.com",
    ];
    for (const value of hostile) {
      expect(() =>
        client.buildUrl(WILDCARD, { pathParams: { subscriptionId: value } })
      ).toThrow();
    }
  });

  test("rejects base URLs with embedded credentials or non-http protocols", () => {
    expect(() => assertSafeBaseUrl("https://user:pass@management.azure.com")).toThrow();
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow();
    expect(() => assertSafeBaseUrl("javascript:alert(1)")).toThrow();
    expect(() => assertSafeBaseUrl("not a url")).toThrow();
    expect(assertSafeBaseUrl("https://management.azure.com/")).toBe(
      "https://management.azure.com"
    );
  });

  test("keeps the outbound origin pinned to the configured base URL", () => {
    const client = okClient(recordingFetch(() => new Response("{}")).fetch);
    const url = client.buildUrl(WILDCARD, { pathParams: { subscriptionId: SUBSCRIPTION } });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded and doubled-encoded traversal segments", () => {
    const hostile = [
      "..",
      "../..",
      "..%2f..%2fetc",
      "%2e%2e%2f%2e%2e",
      "%252e%252e%252f",
      "sub/../../admin",
      "%2e%2e\\%2e%2e",
      "a%00b",
    ];
    for (const value of hostile) {
      expect(() => safePathValue("subscriptionId", value)).toThrow();
    }
  });

  test("rejects malformed percent encoding instead of passing it through", () => {
    expect(() => safePathValue("subscriptionId", "%zz")).toThrow();
    expect(() => safePathValue("subscriptionId", "%E0%A4%A")).toThrow();
  });

  test("encodes benign values so no slash or dot segment survives", () => {
    const encoded = safePathValue("subscriptionId", "sub with space/slash");
    expect(encoded).toBe("sub%20with%20space%2Fslash");
    expect(encoded.includes("/")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("detects __proto__, constructor and prototype keys in nested payloads", () => {
    const protoPayload = JSON.parse('{"ok":true,"__proto__":{"polluted":true}}') as unknown;
    expect(inspectStructure(protoPayload)).toContain("__proto__");

    const viaConstructor = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as unknown;
    expect(inspectStructure(viaConstructor)).toContain("constructor");

    const viaPrototype = JSON.parse('{"a":[{"prototype":"x"}]}') as unknown;
    expect(inspectStructure(viaPrototype)).toContain("prototype");

    expect(FORBIDDEN_KEYS.has("prototype")).toBe(true);
  });

  test("does not pollute Object.prototype when inspecting hostile payloads", () => {
    const payload = JSON.parse('{"__proto__":{"isAdmin":true}}') as unknown;
    expect(inspectStructure(payload)).toContain("__proto__");
    const probe = {} as Record<string, unknown>;
    expect(probe["isAdmin"]).toBeUndefined();
  });

  test("rejects hostile request bodies before any network call", async () => {
    const mock = recordingFetch(() => new Response("{}"));
    const client = okClient(mock.fetch);
    await expect(
      client.customApisCreateOrUpdate(
        { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, apiName: "a" },
        JSON.parse('{"properties":{"__proto__":{"isAdmin":true}}}') as never
      )
    ).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("rejects prototype-polluting query parameter names", () => {
    const client = okClient(recordingFetch(() => new Response("{}")).fetch);
    expect(() =>
      client.buildUrl(WILDCARD, {
        pathParams: { subscriptionId: SUBSCRIPTION },
        query: JSON.parse('{"__proto__":"x"}') as never,
      })
    ).toThrow();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("rejects CRLF and NUL sequences in header values and bearer tokens", () => {
    expect(() => safeHeader("Authorization", `Bearer ${SECRET}\r\nX-Evil: 1`)).toThrow();
    expect(() => safeHeader("X-Custom", "value\nInjected: 1")).toThrow();
    expect(() => safeHeader("X-Custom", "value\u0000tail")).toThrow();
    expect(safeHeader("X-Custom", "safe value")).toBe("safe value");
  });

  test("rejects invalid header names and hostile constructor headers", () => {
    expect(() => safeHeader("X-Evil Header", "v")).toThrow();
    expect(() => safeHeader("X-Evil\r\nInjected", "v")).toThrow();
    expect(() => new OrchidClient({ headers: { "X-Custom": "a\r\nB: c" } })).toThrow();
    expect(() => new OrchidClient({ bearerToken: "tok\r\nInjected: 1" })).toThrow();
  });

  test("rejects CRLF inside path templates", () => {
    const client = okClient(recordingFetch(() => new Response("{}")).fetch);
    expect(() =>
      client.buildUrl(`/subscriptions/{subscriptionId}\r\nX: 1`, {
        pathParams: { subscriptionId: SUBSCRIPTION },
      })
    ).toThrow();
  });
});

describe("redteam: ReDoS / oversized payload DoS", () => {
  test("rejects deeply nested payloads without exhausting the stack", () => {
    const deep = deepObject(DEFAULT_MAX_DEPTH + 5);
    expect(inspectStructure(deep)).toContain("nested deeper");
    expect(() => assertSafeStructure(deep)).toThrow();
  });

  test("rejects payloads that exceed the node budget", () => {
    const wide = { items: Array.from({ length: 500 }, () => ({ a: { b: { c: 1 } } })) };
    expect(inspectStructure(wide, { maxNodes: 100 })).toContain("node budget");
  });

  test("handles a pathological cyclic structure in bounded time", () => {
    const cyclic: Record<string, unknown> = { name: "root" };
    cyclic["self"] = cyclic;
    expect(inspectStructure(cyclic, { maxDepth: 64, maxNodes: 200 })).toContain("nested deeper");
  });

  test("MCP schemas reject oversized and traversal-laden identifiers", async () => {
    const server = createMcpServer(okClient(recordingFetch(() => new Response("{}")).fetch));
    const tooLong = await server.callTool("custom_apis_get", {
      subscriptionId: "a".repeat(5_000),
      resourceGroupName: RESOURCE_GROUP,
      apiName: "a",
    });
    expect(tooLong.isError).toBe(true);

    const traversal = await server.callTool("custom_apis_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "../../secrets",
      apiName: "a",
    });
    expect(traversal.isError).toBe(true);

    const controlChars = await server.callTool("connection_gateways_list", {
      subscriptionId: `${SUBSCRIPTION}\r\nX-Injected: 1`,
    });
    expect(controlChars.isError).toBe(true);
  });

  test("MCP tools reject deeply nested input before Zod parsing", async () => {
    const server = createMcpServer(okClient(recordingFetch(() => new Response("{}")).fetch));
    const nested: Record<string, unknown> = deepObject(60);
    const result = await server.callTool("connections_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      connectionName: "c",
      connection: nested,
    });
    expect(result.isError).toBe(true);
    expect(MCP_TOOLS.length).toBe(26);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redacts secrets from arbitrary text", () => {
    const redacted = redactSecrets(`header Bearer ${SECRET} footer`, [SECRET]);
    expect(redacted.includes(SECRET)).toBe(false);
    expect(redacted).toContain("[redacted]");
  });

  test("error messages never echo the bearer token", async () => {
    const client = new OrchidClient({
      bearerToken: SECRET,
      maxRetries: 0,
      fetch: async () => {
        throw new Error(`upstream auth failed for ${SECRET}`);
      },
    });
    let message = "";
    try {
      await client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message.length).toBeGreaterThan(0);
    expect(message.includes(SECRET)).toBe(false);
  });

  test("ApiError messages from non-2xx responses omit the token", async () => {
    const client = new OrchidClient({
      bearerToken: SECRET,
      maxRetries: 0,
      fetch: async () => new Response(`leak ${SECRET}`, { status: 400 }),
    });
    let message = "";
    try {
      await client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("400");
    expect(message.includes(SECRET)).toBe(false);
  });

  test("concurrent callers share exactly one OAuth refresh", async () => {
    let refreshes = 0;
    let released: (value: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      released = resolve;
    });
    const mock = recordingFetch(() => new Response(JSON.stringify({ value: [] })));
    const client = new OrchidClient({
      fetch: mock.fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        return gate;
      },
    });
    const pending = Promise.all([
      client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION }),
      client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION }),
      client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION }),
    ]);
    released("fresh-token");
    await pending;
    expect(refreshes).toBe(1);
    expect(mock.calls.length).toBe(3);
    for (const call of mock.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer fresh-token");
    }
  });

  test("a failed refresh is not cached and the token is never leaked", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      fetch: async () => new Response("{}"),
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        throw new Error(`refresh rejected for ${SECRET}`);
      },
    });
    await expect(
      client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION })
    ).rejects.toThrow();
    expect(attempts).toBe(1);

    let message = "";
    try {
      await client.connectionGatewaysList({ subscriptionId: SUBSCRIPTION });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(attempts).toBe(2);
    expect(message).toContain("OAuth token refresh failed");
    expect(message.includes(SECRET)).toBe(false);
  });
});
