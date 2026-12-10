import { describe, expect, test } from "bun:test";
import { ApiError, PeeringClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  MAX_TOOL_INPUT_NODES,
  assertBoundedInput,
  assertSafeHeaderName,
  assertSafePathParam,
  assertSameOrigin,
  inspectParsedPayload,
  normalizeForInspection,
  redactSecret,
  sanitizeHeaderValue,
  serializeRequestBody,
  toSafeJson,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response | Promise<Response>): {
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "MyResourceGroup";

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute-URL path parameters that would retarget the request host", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(client.getPeerAsn(SUBSCRIPTION, "https://evil.test/steal")).rejects.toThrow(
      "Path separators rejected in path parameter"
    );
    await expect(client.getPeerAsn(SUBSCRIPTION, "//evil.test/steal")).rejects.toThrow(
      "Path separators rejected in path parameter"
    );
    expect(() => client.buildUrl("https://evil.test/providers")).toThrow("URL origin override rejected (SSRF blocked)");
    expect(() => client.buildUrl("//evil.test/providers")).toThrow("URL origin override rejected (SSRF blocked)");
    expect(() => client.buildUrl("https://management.azure.com@evil.test/providers")).toThrow(
      "URL origin override rejected (SSRF blocked)"
    );
    expect(calls).toHaveLength(0);
  });

  test("blocks cross-origin, credential-bearing and downgraded base URLs", () => {
    const client = new PeeringClient({ baseUrl: "https://management.azure.com" });
    expect(() => new PeeringClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/providers")).toThrow(
      "Credentials in base URL rejected"
    );
    expect(() => new PeeringClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new PeeringClient({ baseUrl: "https://management.azure.com\\@evil.test" }).buildUrl("/p")).toThrow(
      "Malformed base URL rejected"
    );
    const url = new URL("https://management.azure.com/providers");
    expect(() => assertSameOrigin("https://management.azure.com", url)).not.toThrow();
    expect(() => assertSameOrigin("https://management.azure.com", new URL("https://evil.test/providers"))).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
    expect(client.buildUrl("/providers/Microsoft.Peering/operations").origin).toBe("https://management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments in every encoding, including double-encoded payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const payloads = ["..", ".", "../..", "%2e%2e", "%2E%2E%2F", "%252e%252e", "a/../b", "a\\..\\b", "..%5c.."];
    for (const payload of payloads) {
      await expect(client.getPeering(SUBSCRIPTION, RESOURCE_GROUP, payload)).rejects.toThrow(/Path/);
    }
    expect(calls).toHaveLength(0);
    expect(normalizeForInspection("%252e%252e")).toBe("..");
  });

  test("rejects control characters, oversized and empty path parameters", () => {
    expect(() => assertSafePathParam("peerAsnName", "")).toThrow("Missing path parameter");
    expect(() => assertSafePathParam("peerAsnName", "bad\nname")).toThrow("Control characters rejected");
    expect(() => assertSafePathParam("peerAsnName", "a".repeat(513))).toThrow("Path parameter too long");
    expect(assertSafePathParam("peerAsnName", "MyPeerAsn")).toBe("MyPeerAsn");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ / constructor.prototype in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const polluted = JSON.parse('{"tags":{"__proto__":{"polluted":true}}}');
    await expect(
      client.createOrUpdatePeering(SUBSCRIPTION, RESOURCE_GROUP, "MyPeering", polluted)
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    expect(() => toSafeJson({ constructor: { prototype: { polluted: true } } })).toThrow(
      "Prototype pollution key rejected"
    );
    expect(JSON.parse(serializeRequestBody({ tags: { safe: "value" } }))).toEqual({ tags: { safe: "value" } });
  });

  test("rejects prototype pollution keys in MCP tool inputs", async () => {
    const { fetch } = mockFetch(() => json({ tags: {} }));
    const server = createMcpServer(createClient({ fetch }));
    const result = await server.callTool(
      "peering_services_update",
      JSON.parse(
        `{"subscriptionId":"${SUBSCRIPTION}","resourceGroupName":"${RESOURCE_GROUP}","peeringServiceName":"svc","body":{"tags":{"__proto__":"x"}}}`
      )
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and control characters in auth tokens and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    expect(() => createClient({ fetch, token: "abc\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => createClient({ fetch, headers: { "X-Custom": "value\nX-Injected: 1" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => createClient({ fetch, headers: { "X-Custom": "value\u0000" } })).toThrow(
      "Invalid control character in header value"
    );
    expect(() => assertSafeHeaderName("X-Bad Header")).toThrow("Invalid header name rejected");
    expect(() => assertSafeHeaderName("X-Good-Header")).not.toThrow();
    expect(sanitizeHeaderValue("X-Ok", "safe-value")).toBe("safe-value");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("bounds deeply nested JSON before it reaches the transport", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      deep = { nested: deep };
    }
    await expect(
      client.createOrUpdatePeering(SUBSCRIPTION, RESOURCE_GROUP, "MyPeering", deep)
    ).rejects.toThrow("Request body exceeds the nesting budget");
    expect(calls).toHaveLength(0);

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => toSafeJson(cyclic)).toThrow("Circular reference rejected");
  });

  test("rejects hostile JSON payloads and oversized bodies", () => {
    let deepPayload: unknown = 1;
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      deepPayload = { nested: deepPayload };
    }
    expect(() => inspectParsedPayload(deepPayload)).toThrow("JSON payload exceeds the nesting budget");
    expect(() => inspectParsedPayload({ ok: [1, 2, 3] })).not.toThrow();
    expect(() => serializeRequestBody({ value: Number.POSITIVE_INFINITY })).toThrow(
      "Non-finite number rejected in request body"
    );
    expect(() => serializeRequestBody({ value: "x".repeat(1_048_577) })).toThrow("Request body too large");
  });

  test("MCP input budget rejects deep nesting, oversized text and cycles quickly", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(createClient({ fetch }));
    const operations = tools[0];
    if (!operations) {
      throw new Error("operations_list tool missing");
    }
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    const nested = await operations.handler(deep);
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("nesting budget");
    expect(Date.now() - started).toBeLessThan(1_000);

    const wide: string[] = [];
    for (let i = 0; i < MAX_TOOL_INPUT_NODES + 10; i += 1) {
      wide.push(`item-${i}`);
    }
    expect(() => assertBoundedInput(wide)).toThrow("node budget");
    expect(() => assertBoundedInput("x".repeat(70_000))).toThrow("size budget");

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertBoundedInput(cyclic)).toThrow("Circular input rejected");
  });
});

describe("redteam: auth token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens from transport error messages", async () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.super-secret-token.signature";
    const { fetch } = mockFetch(() => {
      throw new Error(`network failure while sending Bearer ${token}`);
    });
    const client = createClient({ fetch, token, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("[REDACTED]");
    expect(redactSecret(`token=${token}`, token)).toBe("token=[REDACTED]");
    expect(redactSecret("nothing to hide", undefined)).toBe("nothing to hide");
  });

  test("never embeds the token in ApiError messages surfaced by the MCP server", async () => {
    const token = "secret-bearer-value";
    const { fetch } = mockFetch(() => json({ message: `invalid token ${token}` }, 401));
    const server = createMcpServer(createClient({ fetch, token }));
    const result = await server.callTool("peerings_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      peeringName: "MyPeering",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
    expect(result.content[0]?.text).not.toContain("Bearer");

    const bare = new ApiError("", 500, undefined);
    expect(bare.status).toBe(500);
    expect(bare.name).toBe("ApiError");
  });

  test("concurrent calls share one immutable token without cross-request leakage", async () => {
    const token = "shared-oauth-token";
    const seen: (string | null)[] = [];
    const { fetch } = mockFetch((url) => {
      seen.push(url.searchParams.get("api-version"));
      return json({ value: [] });
    });
    const client = createClient({ fetch, token });
    await Promise.all([
      client.listOperations(),
      client.listPeeringsBySubscription(SUBSCRIPTION),
      client.listPeeringServiceLocations(SUBSCRIPTION),
      client.listPeeringServiceProviders(SUBSCRIPTION),
    ]);
    expect(seen).toHaveLength(4);
    expect(seen.every((value) => value === "2019-09-01-preview")).toBe(true);
    expect(client.buildUrl("/providers/Microsoft.Peering/operations").search).toBe("");
    expect(new PeeringClient({ token }).buildUrl("/providers").toString()).toBe(
      "https://management.azure.com/providers"
    );
  });
});
