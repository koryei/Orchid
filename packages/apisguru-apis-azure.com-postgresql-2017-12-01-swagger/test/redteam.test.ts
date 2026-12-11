import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MAX_STRING_LENGTH,
  OrchidClient,
  assertSafeInput,
  createMcpServer,
  redactSecrets,
  sanitizeJsonValue,
  type FetchLike,
} from "../src/index";
import { RESOURCE_GROUP, SERVER, SERVER_NAME, SUB_ID } from "./fixtures";

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;

function recordingFetch(body: unknown = SERVER): { fetch: FetchLike; calls: number } {
  const state = { calls: 0 };
  const fetchImpl: FetchLike = async () => {
    state.calls += 1;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return {
    fetch: fetchImpl,
    get calls(): number {
      return state.calls;
    },
  };
}

function nest(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute URLs, schemes and host overrides smuggled through path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const hostile = [
      "http://169.254.169.254/latest/meta-data",
      "https://evil.test/steal",
      "//evil.test/steal",
      "file:///etc/passwd",
      "management.azure.com@evil.test",
      "sub:id",
    ];
    for (const value of hostile) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: value })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("rejects hostile path templates, credentialed base URLs and header-style query keys", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("https://evil.test/servers")).toThrow("Unsafe path template");
    expect(() => client.buildUrl("//evil.test/servers")).toThrow("Unsafe path template");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x?redirect=evil.test", { subscriptionId: SUB_ID })).toThrow(
      "Unsafe path template"
    );
    const credentialed = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com", subscriptionId: SUB_ID });
    expect(() => credentialed.buildUrl("/servers")).toThrow("must not embed credentials");
    const queryKey = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/servers", {}, queryKey)).toThrow("Forbidden query parameter");
  });
});

describe("redteam: path traversal", () => {
  test("blocks raw, encoded, double encoded and slash-bearing traversal sequences", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const hostile = [
      "../../etc/passwd",
      "..%2f..%2fetc%2fpasswd",
      "%2e%2e/%2e%2e/etc/passwd",
      "%252e%252e%252fsecret",
      "a%2fb",
      "a%5cb",
      "..\\windows\\system32",
      "%00null",
    ];
    for (const value of hostile) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/servers/{serverName}", { subscriptionId: SUB_ID, serverName: value })).toThrow(
        "Unsafe path parameter"
      );
    }
    const url = client.buildUrl("/subscriptions/{subscriptionId}/servers/{serverName}", {
      subscriptionId: SUB_ID,
      serverName: SERVER_NAME,
    });
    expect(url.pathname).toBe(`/subscriptions/${SUB_ID}/servers/${SERVER_NAME}`);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in JSON payloads without polluting Object.prototype", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"safe":1}') as Record<string, unknown>;
    expect(() => sanitizeJsonValue(hostile)).toThrow("Forbidden JSON key");
    expect(() => sanitizeJsonValue(JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}'))).toThrow(
      "Forbidden JSON key"
    );
    const clean = sanitizeJsonValue({ safe: 1 }) as Record<string, unknown>;
    expect(clean.safe).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("blocks prototype-polluting keys in MCP tool input and record schemas", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME };
    const pollutedInput = JSON.parse('{"__proto__":{"isError":false}}') as Record<string, unknown>;
    const polluted = await server.callTool("servers_get", { ...base, ...pollutedInput });
    expect(polluted.isError).toBe(true);
    const pollutedTags = await server.callTool("servers_update", {
      ...base,
      parameters: { tags: JSON.parse('{"__proto__":"x"}') as Record<string, string> },
    });
    expect(pollutedTags.isError).toBe(true);
    expect(({} as Record<string, unknown>).isError).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF sequences in custom headers and bearer tokens", async () => {
    const crlfClient = new OrchidClient({
      fetch: recordingFetch().fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      headers: { "X-Custom": "value\r\nX-Injected: 1" },
    });
    await expect(crlfClient.listServers()).rejects.toThrow("Invalid control character");
    const tokenClient = new OrchidClient({
      fetch: recordingFetch().fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: "token\r\nX-Injected: 1",
    });
    await expect(tokenClient.listServers()).rejects.toThrow("Invalid control character");
    const nameClient = new OrchidClient({
      fetch: recordingFetch().fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      headers: { "Bad Name": "value" },
    });
    await expect(nameClient.listServers()).rejects.toThrow("Invalid header name");
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/servers", {}, { "api-version": "2017-12-01\r\nX-Injected: 1" })).toThrow(
      "Invalid control character"
    );
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects deeply nested, oversized and cyclic inputs before Zod parsing", async () => {
    expect(() => assertSafeInput(nest(200))).toThrow("nesting exceeds limit");
    expect(() => assertSafeInput("a".repeat(MAX_STRING_LENGTH + 1))).toThrow("exceeds length limit");
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafeInput(cyclic)).toThrow("Cyclic input rejected");
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch, subscriptionId: SUB_ID }));
    const deep = await server.callTool("servers_update", nest(200));
    expect(deep.isError).toBe(true);
    const huge = await server.callTool("servers_update", "a".repeat(MAX_STRING_LENGTH + 1));
    expect(huge.isError).toBe(true);
    const manyKeys = await server.callTool("servers_update", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      parameters: { tags: Object.fromEntries(Array.from({ length: 128 }, (_item, index) => [`k${index}`, "v"])) },
    });
    expect(manyKeys.isError).toBe(true);
  });

  test("rejects oversized response bodies", async () => {
    const fetchImpl: FetchLike = async () => new Response("x".repeat(256), { status: 200 });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0, maxResponseBytes: 32 });
    const error = await client.listServers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Response body exceeds size limit");
    }
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("redacts bearer tokens and credential fields from error text", () => {
    expect(redactSecrets("Authorization: Bearer super.secret-token")).not.toContain("super.secret-token");
    expect(redactSecrets('{"access_token":"abc123","ok":true}')).not.toContain("abc123");
    expect(redactSecrets("client_secret=hunter2")).not.toContain("hunter2");
    const error = new ApiError("failed with Bearer leaked-token-value", 401, undefined);
    expect(error.message).not.toContain("leaked-token-value");
    expect(error.status).toBe(401);
  });

  test("coalesces concurrent token refreshes into a single OAuth round trip", async () => {
    const fetcher = recordingFetch();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: fetcher.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 1));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.getServer(SERVER_PARAMS)));
    expect(refreshes).toBe(1);
    expect(results).toHaveLength(8);
    expect(results[0]?.name).toBe(SERVER_NAME);
    expect(fetcher.calls).toBe(8);
  });

  test("MCP tool errors never echo the bearer token", async () => {
    const fetchImpl: FetchLike = async () => new Response("Bearer leaked-mcp-token", { status: 401 });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 }));
    const result = await server.callTool("servers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    expect(result.content[0]?.text).not.toContain("leaked-mcp-token");
  });
});
