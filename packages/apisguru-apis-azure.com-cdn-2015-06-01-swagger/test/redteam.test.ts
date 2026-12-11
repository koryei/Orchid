import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type JsonObject,
  type Profile,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PROFILE: Profile = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn",
  name: "cdn",
  type: "Microsoft.Cdn/profiles",
  location: "westus",
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
};

/* ------------------------------------------------------------------ */
/* SSRF / origin override                                             */
/* ------------------------------------------------------------------ */

describe("red team: SSRF and origin override", () => {
  test("rejects credentialed, scripted and malformed base URLs", () => {
    const credentialed = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => credentialed.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow(
      "Base URL must not contain credentials"
    );
    const scripted = new OrchidClient({ baseUrl: "javascript:alert(1)" });
    expect(() => scripted.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow(
      "Unsupported protocol"
    );
    const garbage = new OrchidClient({ baseUrl: "not a url" });
    expect(() => garbage.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow("Invalid base URL");
  });

  test("a hostile path parameter can never move the request off-origin", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    await client.profilesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "//evil.example/steal",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toContain("evil.example");
    expect(url.pathname).toContain("%2F%2F");
  });

  test("query values that look like absolute URLs stay query parameters", () => {
    const client = new OrchidClient();
    const injected = client.buildUrl("/providers/Microsoft.Cdn/operations", {
      "api-version": "https://evil.example/x",
    });
    expect(injected.origin).toBe("https://management.azure.com");
    expect(injected.host).toBe("management.azure.com");
    expect(injected.searchParams.get("api-version")).toBe("https://evil.example/x");
  });
});

/* ------------------------------------------------------------------ */
/* Path traversal                                                     */
/* ------------------------------------------------------------------ */

describe("red team: path traversal", () => {
  const base = { subscriptionId: "sub", resourceGroupName: "rg" };

  test("rejects literal, percent-encoded and backslash traversal segments", async () => {
    const { fetch } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostileValues = [
      "../../subscriptions/other",
      "%2e%2e%2fother",
      "..%2F..%2Fother",
      "..\\other",
      ".%2e/other",
    ];
    for (const hostile of hostileValues) {
      await expect(client.profilesGet({ ...base, profileName: hostile })).rejects.toThrow(
        "Path traversal detected"
      );
    }
  });

  test("rejects control characters in path parameters and query values", async () => {
    const { fetch } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.profilesGet({ ...base, profileName: "cdn\r\nX: 1" })).rejects.toThrow(
      "Invalid control character"
    );
    expect(() =>
      client.buildUrl("/providers/Microsoft.Cdn/operations", { "api-version": "2015-06-01\nX: 1" })
    ).toThrow("Invalid control character");
  });

  test("double-encodes already encoded slashes instead of letting them split the path", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    await client.profilesGet({ ...base, profileName: "a%2fb" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("a%252fb");
    expect(url.pathname.split("/")).not.toContain("a");
  });
});

/* ------------------------------------------------------------------ */
/* Prototype pollution                                                */
/* ------------------------------------------------------------------ */

describe("red team: prototype pollution", () => {
  const base = { subscriptionId: "sub", resourceGroupName: "rg", profileName: "cdn" };

  test("rejects __proto__ in a JSON request body without polluting Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostile = JSON.parse('{"location":"westus","__proto__":{"polluted":true}}') as JsonObject;
    await expect(client.profilesCreate({ ...base, body: hostile })).rejects.toThrow(
      "Prototype pollution attempt detected"
    );
    expect(calls).toHaveLength(0);
    expect(Object.prototype.hasOwnProperty.call({}, "polluted")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects constructor/prototype keys in nested bodies and query objects", async () => {
    const { fetch } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const nested = JSON.parse(
      '{"location":"westus","properties":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as JsonObject;
    await expect(client.profilesCreate({ ...base, body: nested })).rejects.toThrow(
      "Prototype pollution attempt detected"
    );
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.Cdn/operations", hostileQuery)).toThrow(
      "Prototype pollution attempt detected"
    );
  });

  test("MCP tool handler rejects polluting keys before Zod parsing", async () => {
    const { fetch } = mockFetch(() => json(PROFILE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const hostile: unknown = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"rg","profileName":"cdn","__proto__":{"polluted":true}}'
    );
    const result = await server.callTool("profiles_get", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution attempt detected");
  });
});

/* ------------------------------------------------------------------ */
/* CRLF / header injection                                            */
/* ------------------------------------------------------------------ */

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in custom header names and values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const badName = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Evil\r\nInjected": "1" },
    });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");
    const badValue = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Test": "ok\nX-Injected: 1" },
    });
    await expect(badValue.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF smuggled through the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessToken: "token\r\nX-Injected: yes",
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

/* ------------------------------------------------------------------ */
/* ReDoS / denial of service                                          */
/* ------------------------------------------------------------------ */

describe("red team: ReDoS and denial of service", () => {
  const base = { subscriptionId: "sub", resourceGroupName: "rg", profileName: "cdn" };

  test("oversized strings are rejected in bounded time", async () => {
    const { fetch } = mockFetch(() => json(PROFILE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = performance.now();
    const result = await server.callTool("profiles_get", {
      ...base,
      profileName: "a".repeat(200_000),
    });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(elapsed).toBeLessThan(1_000);
  });

  test("deeply nested payloads are rejected before schema validation", async () => {
    const { fetch } = mockFetch(() => json(PROFILE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    let deep: Record<string, unknown> = { sku: { name: "Standard" } };
    for (let level = 0; level < 400; level += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("profiles_create", {
      ...base,
      body: { location: "westus", properties: deep },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting is too deep");
  });

  test("server-side body size limits stop oversized requests", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, maxRetries: 0, maxBodyBytes: 128 });
    await expect(
      client.profilesCreate({ ...base, body: { location: "westus", tags: { big: "x".repeat(500) } } })
    ).rejects.toThrow("Request body exceeds limit");
    expect(calls).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ */
/* Auth token leakage and refresh races                               */
/* ------------------------------------------------------------------ */

describe("red team: auth token leakage and refresh races", () => {
  const base = { subscriptionId: "sub", resourceGroupName: "rg", profileName: "cdn" };
  const secret = "super-secret-token-value";

  test("bearer tokens are redacted from transport errors", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${secret}`);
    };
    const client = new OrchidClient({ fetch: failing, maxRetries: 0, accessToken: secret });
    const error: unknown = await client.profilesGet(base).catch((caught: unknown) => caught);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[REDACTED]");
  });

  test("bearer tokens echoed by the server are redacted from error bodies", async () => {
    const echo: FetchLike = async () =>
      new Response(JSON.stringify({ code: "Unauthorized", message: `bad token ${secret}` }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    const client = new OrchidClient({ fetch: echo, maxRetries: 0, accessToken: secret });
    const error: unknown = await client.profilesGet(base).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    const serialized = JSON.stringify(error instanceof ApiError ? error.body : "");
    expect(serialized).not.toContain(secret);
    expect(serialized).toContain("[REDACTED]");
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      const issued = refreshes;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 5);
      });
      return `token-${issued}`;
    };
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, accessTokenProvider: provider });
    await Promise.all([
      client.profilesGet(base),
      client.profilesGet(base),
      client.profilesGet(base),
      client.profilesGet(base),
      client.operationsList(),
    ]);
    expect(refreshes).toBe(1);
    const authHeaders = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(authHeaders.size).toBe(1);
    expect(authHeaders.has("Bearer token-1")).toBe(true);
    await client.profilesGet(base);
    expect(refreshes).toBe(2);
  });
});
