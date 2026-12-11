import { describe, expect, test } from "bun:test";
import { TokenProvider } from "../src/auth";
import {
  ApiError,
  MAX_BODY_DEPTH,
  OrchidClient,
  assertSafePayload,
  isForbiddenKey,
  redactSecrets,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, assertNoPrototypePollution, createMcpServer, createMcpTools } from "../src/mcp";
import { MAX_PROPERTY_DEPTH } from "../src/tmp-snippet";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic2";

interface Call {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(handler: (call: Call, index: number) => Response = () => json({})): {
  fetch: FetchLike;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Call = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return handler(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("rejects non-HTTP base URLs and never lets a path parameter change the origin", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "gopher://evil.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    for (const hostile of ["//evil.test", "https://evil.test", "..%2f..%2fevil", "a\u0000b"]) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: hostile })).toThrow();
    }
    const encoded = client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "a@evil.test" });
    expect(encoded.origin).toBe("https://management.azure.com");
    expect(encoded.pathname).toBe("/subscriptions/a%40evil.test");
  });

  test("keeps the configured origin and path prefix for every request", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/prefix" });
    await client.topicsGet(SUB, RG, TOPIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.username).toBe("");
    expect(url.password).toBe("");
    expect(url.pathname.startsWith("/prefix/subscriptions/")).toBe(true);
  });

  test("rejects a path template that would escape the base path", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/prefix" });
    expect(() => client.buildUrl("/../../admin")).toThrow("URL path escape blocked");
    expect(() => client.buildUrl("https://evil.test/x")).toThrow("Unsafe path template");
    expect(() => client.buildUrl("/a\r\nb")).toThrow("Unsafe path template");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("blocks dot segments, encoded dots and encoded separators", () => {
    const client = new OrchidClient();
    const payloads = ["..", "../../etc/passwd", "%2e%2e", "%2E%2E%2f", "a%2fb", "a\\b", "a/b", "%00"];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: payload })).toThrow();
    }
  });

  test("blocks traversal in the multi-segment scope parameter", () => {
    const client = new OrchidClient();
    for (const payload of ["a/../../b", "%2e%2e/x", "a\\b", "a?b", "a#b"]) {
      expect(() => client.buildUrl("/{scope}/providers/x", { scope: payload })).toThrow("Unsafe scope parameter");
    }
    const url = client.buildUrl("/{scope}/providers/x", { scope: `/subscriptions/${SUB}/` });
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/x`);
  });

  test("blocks CRLF in path parameters before they reach the URL", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "a\r\nX-Injected: 1" })).toThrow();
  });

  test("never issues a request for a hostile path parameter", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.topicsGet(SUB, RG, "../../admin")).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("flags __proto__, constructor and prototype keys", () => {
    for (const key of ["__proto__", "constructor", "prototype"]) {
      expect(isForbiddenKey(key)).toBe(true);
    }
    expect(isForbiddenKey("properties")).toBe(false);
  });

  test("assertSafePayload rejects nested pollution keys and leaves Object.prototype clean", () => {
    const hostile = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}') as unknown;
    expect(() => assertSafePayload(hostile)).toThrow("Unsafe request body key: __proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(() => assertSafePayload({ a: { b: [{ constructor: { prototype: { x: 1 } } }] } })).toThrow();
    expect(() => assertSafePayload({ ok: true, nested: [{ fine: "yes" }] })).not.toThrow();
  });

  test("refuses to send a polluting body over the wire", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"location":"westus2","__proto__":{"polluted":true}}') as { location: string };
    await expect(client.topicsCreateOrUpdate(SUB, RG, TOPIC, hostile)).rejects.toThrow("Unsafe request body key");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject pollution keys in tag maps and property maps", async () => {
    const { fetch, calls } = mockFetch();
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    const hostile = JSON.parse(
      `{"subscriptionId":"${SUB}","resourceGroupName":"${RG}","topicName":"${TOPIC}","body":{"location":"westus2","tags":{"__proto__":"x"}}}`
    ) as unknown;
    const result = await tool.handler(hostile);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("assertNoPrototypePollution walks arrays and objects", () => {
    expect(() => assertNoPrototypePollution({ list: [{ constructor: 1 }] })).toThrow("Forbidden key: constructor");
    expect(() => assertNoPrototypePollution({ fine: [1, "two", null] })).not.toThrow();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in auth headers, custom headers and header names", async () => {
    const authInjected = new OrchidClient({
      fetch: mockFetch().fetch,
      getAuthHeader: () => "Bearer token\r\nX-Evil: 1",
    });
    await expect(authInjected.topicTypesList()).rejects.toThrow("Invalid CRLF sequence");

    const headerInjected = new OrchidClient({ fetch: mockFetch().fetch, headers: { "X-Test": "a\nInjected: 1" } });
    await expect(headerInjected.topicTypesList()).rejects.toThrow("Invalid CRLF sequence");

    expect(() => new OrchidClient({ headers: { "X-Bad\r\nInjected": "1" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ headers: { "X Bad": "1" } })).toThrow("Invalid header name");
  });

  test("rejects NUL and other control characters in header values", async () => {
    const client = new OrchidClient({ fetch: mockFetch().fetch, headers: { "X-Test": "a\u0000b" } });
    await expect(client.topicTypesList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("TokenProvider refuses a token carrying a CRLF injection", async () => {
    const provider = new TokenProvider(() => "abc\r\nX-Injected: 1");
    await expect(provider.get()).rejects.toThrow("Refusing unsafe access token");
    expect(provider.token).toBeUndefined();
    const empty = new TokenProvider(() => "");
    await expect(empty.get()).rejects.toThrow("Refusing unsafe access token");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("bounds identifier length and filter length in the MCP schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_list_by_subscription");
    if (!tool) {
      throw new Error("topics_list_by_subscription tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: "a".repeat(257) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, filter: "a".repeat(1025) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, top: 101 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, top: 1 }).success).toBe(true);
  });

  test("a pathological filter string is rejected in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_list_by_subscription");
    if (!tool) {
      throw new Error("topics_list_by_subscription tool missing");
    }
    const started = Date.now();
    const evil = `${"a".repeat(1024)}!`;
    const result = tool.inputSchema.safeParse({ subscriptionId: SUB, filter: evil });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("rejects deeply nested request bodies without overflowing the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_BODY_DEPTH + 20; i += 1) {
      deep = { next: deep };
    }
    expect(() => assertSafePayload(deep)).toThrow("maximum nesting depth");
    expect(() => assertSafePayload({ a: { b: { c: 1 } } })).not.toThrow();
  });

  test("rejects bodies with too many nodes", async () => {
    const wide: Record<string, number> = {};
    for (let i = 0; i < 10_001; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertSafePayload(wide)).toThrow("maximum node count");
    const { fetch, calls } = mockFetch();
    await expect(
      new OrchidClient({ fetch }).topicsUpdate(SUB, RG, TOPIC, { tags: wide as unknown as Record<string, string> })
    ).rejects.toThrow("maximum node count");
    expect(calls).toHaveLength(0);
  });

  test("caps deeply nested loose values in the MCP schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_PROPERTY_DEPTH + 2; i += 1) {
      deep = { next: deep };
    }
    const input = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
      body: { location: "westus2", properties: { inputSchemaMapping: deep } },
    };
    expect(tool.inputSchema.safeParse(input).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        topicName: TOPIC,
        body: { location: "westus2", properties: { inputSchemaMapping: { a: { b: 1 } } } },
      }).success
    ).toBe(true);
  });
});

describe("redteam: secret leakage and OAuth refresh races", () => {
  test("redactSecrets removes bearer tokens and key material", () => {
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).not.toContain("abc.def.ghi");
    expect(redactSecrets("https://x.test/?sig=SECRETSIG&se=1")).toContain("sig=[redacted]");
    expect(redactSecrets("AccountKey=YWJjZGVmZ2hpamtsbW5vcA==")).not.toContain("YWJjZGVmZ2hpamtsbW5vcA==");
    expect(redactSecrets("plain failure")).toBe("plain failure");
  });

  test("network errors carrying credentials are surfaced redacted", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error("connect failed for Bearer super-secret-token"));
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, getAuthHeader: () => "Bearer super-secret-token" });
    const error = await client.topicTypesList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("super-secret-token");
      expect(error.message).toContain("[redacted]");
    }
  });

  test("MCP tool errors never echo the token", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error("bad gateway for key=topsecretvalue"));
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("topic_types_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("topsecretvalue");
  });

  test("a stale refresh resolved after invalidate never overwrites the fresh token", async () => {
    const resolvers: ((token: string) => void)[] = [];
    const provider = new TokenProvider(
      () =>
        new Promise<string>((resolve) => {
          resolvers.push(resolve);
        })
    );
    const stale = provider.get();
    provider.invalidate();
    const fresh = provider.get();
    resolvers[1]?.("fresh-token");
    expect(await fresh).toBe("fresh-token");
    resolvers[0]?.("stale-token");
    expect(await stale).toBe("stale-token");
    expect(provider.token).toBe("fresh-token");
  });

  test("twenty concurrent callers share exactly one refresh and one token", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => provider.authorizationHeader()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["Bearer token-1"]));
    expect(provider.refreshCount).toBe(1);
  });

  test("ApiError keeps its status while its message is redacted", async () => {
    const { fetch } = mockFetch(() => json({ message: "token=leaked-secret-value" }, 401));
    const error = await new OrchidClient({ fetch, maxRetries: 0 }).topicTypesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain("leaked-secret-value");
    }
  });
});
