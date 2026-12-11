import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  SecurityError,
  TokenCache,
  jsonBudgetIssue,
  redactSecrets,
  sanitizeJson,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const params = { subscriptionId: "sub-1", resourceGroupName: "rg", namespaceName: "ns" };
const hubParams = { ...params, notificationHubName: "hub" };

describe("red team: SSRF and origin override", () => {
  test("absolute, protocol-relative and credential URLs never leave the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of [
      "https://evil.test/steal",
      "http://evil.test:8080/steal",
      "https://169.254.169.254/latest/meta-data",
    ]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).toBe("management.azure.com");
    }
    expect(() => client.buildUrl("//169.254.169.254/latest/meta-data")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("@evil.test/steal")).not.toThrow();
    expect(client.buildUrl("@evil.test/steal").origin).toBe("https://management.azure.com");
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pw@evil.test" }).buildUrl("/providers/x")
    ).toThrow(SecurityError);
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      SecurityError
    );
    expect(() => new OrchidClient({ baseUrl: "gopher://evil.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("red team: path traversal", () => {
  test("dot-segment path parameters cannot escape their segment", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["..", "../..", ".", "././"]) {
      expect(() =>
        client.buildUrl(`/subscriptions/sub-1/resourceGroups/${hostile}/providers/x`)
      ).toThrow("Path traversal");
    }
    for (const hostile of ["%2e%2e", "%2E%2E%2F", "..%2f.."]) {
      const url = client.buildUrl(
        `/subscriptions/sub-1/resourceGroups/${encodeURIComponent(hostile)}/providers/x`
      );
      expect(url.pathname.startsWith("/subscriptions/sub-1/resourceGroups/")).toBe(true);
      expect(url.pathname.split("/").includes("..")).toBe(false);
      expect(url.pathname.endsWith("/providers/x")).toBe(true);
      expect(url.origin).toBe("https://management.azure.com");
    }
    expect(() => client.buildUrl("/subscriptions/%zz/secrets")).toThrow("Malformed percent-encoding");
  });

  test("encoded slashes and traversal payloads stay inside one path segment", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.namespacesGet({
      ...params,
      namespaceName: "../../etc/passwd",
      resourceGroupName: "a%2f..%2fb",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/sub-1/resourceGroups/a%252f..%252fb/providers/Microsoft.NotificationHubs/namespaces/..%2F..%2Fetc%2Fpasswd`
    );
    expect(url.pathname.split("/").includes("..")).toBe(false);
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("control characters and backslashes are rejected before any request", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await expect(
      client.notificationHubsGet({ ...hubParams, notificationHubName: "hub\r\nX-Injected: 1" })
    ).rejects.toThrow("control characters");
    await expect(
      client.notificationHubsGet({ ...hubParams, notificationHubName: "..\\..\\windows" })
    ).rejects.toThrow("backslashes");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys never reach the request body", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse(
      '{"location":"eastus","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    );
    await client.namespacesCreateOrUpdate(hostile, params);
    const body = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(body)).toEqual(["location"]);
    expect(body.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeJson drops blocked keys deep in arrays and objects", () => {
    const input = JSON.parse('{"a":[{"__proto__":{"x":1},"keep":2}],"constructor":{"y":3}}');
    const clean = sanitizeJson(input) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["a"]);
    expect(Object.getPrototypeOf(clean)).toBeNull();
    const first = (clean.a as Record<string, unknown>[])[0] as Record<string, unknown>;
    expect(Object.keys(first)).toEqual(["keep"]);
    expect(Object.getPrototypeOf(first)).toBeNull();
    expect((Object.prototype as Record<string, unknown>).x).toBeUndefined();
    expect((Object.prototype as Record<string, unknown>).y).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in custom headers, header names and bearer tokens is rejected", async () => {
    const { fetch, calls } = recorder();
    await expect(
      new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      new OrchidClient({ fetch, headers: { "X-Trace": "a\u0000b" } }).operationsList()
    ).rejects.toThrow("control character");
    await expect(
      new OrchidClient({ fetch, headers: { "Bad Header": "v" } }).operationsList()
    ).rejects.toThrow("Invalid header name");
    await expect(
      new OrchidClient({ fetch, accessToken: "token\r\nX-Admin: true" }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("deeply nested and oversized payloads are rejected without recursion", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, maxPayloadChars: 512 });
    let deep: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.notificationHubsDebugSend(deep as never, hubParams)).rejects.toThrow(
      "nesting exceeds"
    );
    await expect(
      client.notificationHubsDebugSend({ blob: "x".repeat(2_000) }, hubParams)
    ).rejects.toThrow("exceeds 512 characters");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas bound path parameters and body payloads", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recorder().fetch }));
    const get = tools.find((tool) => tool.name === "notification_hubs_get");
    if (!get) {
      throw new Error("notification_hubs_get tool missing");
    }
    expect(get.inputSchema.safeParse({ ...hubParams, notificationHubName: "a".repeat(300) }).success).toBe(
      false
    );
    expect(get.inputSchema.safeParse({ ...hubParams, namespaceName: "ns\r\nX: 1" }).success).toBe(false);
    expect(get.inputSchema.safeParse(hubParams).success).toBe(true);

    const debug = tools.find((tool) => tool.name === "notification_hubs_debug_send");
    if (!debug) {
      throw new Error("notification_hubs_debug_send tool missing");
    }
    let nested: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      nested = { nested };
    }
    expect(debug.inputSchema.safeParse({ ...hubParams, body: nested }).success).toBe(false);
    expect(
      debug.inputSchema.safeParse({ ...hubParams, body: { wide: Array.from({ length: 6_000 }, () => 1) } })
        .success
    ).toBe(false);
  });

  test("jsonBudgetIssue walks hostile input iteratively", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 100_000; i += 1) {
      deep = [deep];
    }
    expect(jsonBudgetIssue(deep, { maxDepth: 32 })).toContain("nesting exceeds 32");
    expect(jsonBudgetIssue({ a: 1 }, { maxDepth: 32 })).toBeNull();
  });
});

describe("red team: token leakage and OAuth refresh race", () => {
  test("bearer tokens, SAS keys and policy keys are redacted from errors and tool output", async () => {
    const leaky: FetchLike = async () =>
      new Response(
        JSON.stringify({
          code: "AuthorizationFailed",
          message: "Bearer sk-live-SECRET-123 failed",
          primaryKey: "super-secret-primary-key",
          connectionString: "Endpoint=sb://x/;SharedAccessKey=abc123;",
        }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    const server = createMcpServer(new OrchidClient({ fetch: leaky, maxRetries: 0 }));
    const result = await server.callTool("namespaces_get", params);
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text).not.toContain("sk-live-SECRET-123");
    expect(text).not.toContain("super-secret-primary-key");
    expect(text).not.toContain("abc123");
    expect(text).toContain("[REDACTED]");

    const client = new OrchidClient({ fetch: leaky, maxRetries: 0, accessToken: "live-token-xyz" });
    const error = await client.namespacesGet(params).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("live-token-xyz");
      expect(error.message).not.toContain("super-secret-primary-key");
      expect(error.message).toContain("HTTP 403");
    }

    expect(redactSecrets("token=Bearer abc.def.ghi")).toBe("token=Bearer [REDACTED]");
    expect(redactSecrets("?sig=Zm9vYmFy&x=1")).toBe("?sig=[REDACTED]&x=1");
    expect(redactSecrets("primaryKey: abc123 | code: X")).toBe("primaryKey: [REDACTED] | code: X");
    expect(redactSecrets("prefix my-secret suffix", ["my-secret"])).toBe("prefix [REDACTED] suffix");
  });

  test("concurrent callers share exactly one OAuth refresh", async () => {
    let refreshes = 0;
    let release: (token: string) => void = () => {};
    const gate = new Promise<string>((resolve) => {
      release = resolve;
    });
    const cache = new TokenCache(async () => {
      refreshes += 1;
      return gate;
    });
    const pending = Array.from({ length: 25 }, () => cache.get());
    expect(refreshes).toBe(1);
    release("fresh-token");
    const tokens = await Promise.all(pending);
    expect(new Set(tokens)).toEqual(new Set(["fresh-token"]));
    expect(refreshes).toBe(1);
    expect(await cache.get()).toBe("fresh-token");
    expect(refreshes).toBe(1);
  });

  test("a 401 invalidates the cached token so the next call refreshes once", async () => {
    let issued = 0;
    const { fetch } = recorder();
    const responses: Response[] = [
      new Response(JSON.stringify({ code: "ExpiredAuthenticationToken" }), { status: 401 }),
    ];
    const guarded: FetchLike = async (input, init) => {
      const next = responses.shift();
      if (next) {
        return next;
      }
      return fetch(input, init);
    };
    const client = new OrchidClient({
      fetch: guarded,
      maxRetries: 0,
      tokenProvider: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(issued).toBe(1);
    await client.operationsList();
    expect(issued).toBe(2);
  });

  test("parallel requests through the client issue a single refresh", async () => {
    let issued = 0;
    const { fetch, calls } = recorder();
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.operationsList(),
      client.namespacesGet(params),
      client.notificationHubsGet(hubParams),
    ]);
    expect(issued).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});
