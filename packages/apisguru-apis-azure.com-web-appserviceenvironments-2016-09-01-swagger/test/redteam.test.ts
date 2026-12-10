import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, redactSecrets, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, guardToolInput } from "../src/mcp";
import { ENVIRONMENT, ENVIRONMENT_NAME, RESOURCE_GROUP, SUB_ID, WORKER_POOL } from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, name: ENVIRONMENT_NAME } as const;

describe("red-team: SSRF / origin override", () => {
  test("keeps every request on the configured origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    const base = new URL(client.baseUrl);
    for (const template of ["//evil.example/path", "/../..//evil.example", "/a/../../b"]) {
      const resolved = client.buildUrl(template);
      expect(resolved.origin).toBe(base.origin);
    }
  });

  test("rejects userinfo-smuggled hosts, credential base URLs and non-http protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com@evil.example" }).buildUrl("/x")).toThrow(
      "Credentials in base URL are not allowed"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "Credentials in base URL are not allowed"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "gopher://evil.example" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot-segments, encoded separators and NUL bytes in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const template =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}";
    for (const attack of ["../secret", "..", "%2e%2e%2f", "a/b", "a\\b", "name\u0000", "x%00y", "%2E%2E"]) {
      expect(() => client.buildUrl(template, { resourceGroupName: RESOURCE_GROUP, name: attack })).toThrow(
        "Unsafe path parameter rejected (path traversal)"
      );
    }
  });

  test("rejects traversal inside the subscription path segment", () => {
    const client = new OrchidClient({ subscriptionId: "../other-sub" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments")
    ).toThrow("Unsafe path parameter rejected (path traversal)");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const polluted = JSON.parse('{"location":"westus","__proto__":{"polluted":true}}');
    await expect(client.createOrUpdateEnvironment(ENV_PARAMS, polluted)).rejects.toThrow(
      "Prototype pollution attempt rejected"
    );
    const nested = JSON.parse('{"location":"westus","tags":{"constructor":{"prototype":{}}}}');
    await expect(client.createOrUpdateEnvironment(ENV_PARAMS, nested)).rejects.toThrow(
      "Prototype pollution attempt rejected"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects pollution keys in query maps and MCP tool input", async () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/hostingEnvironments", {}, JSON.parse('{"__proto__":"x"}'))).toThrow(
      "Prototype pollution attempt rejected"
    );
    const pollutedInput = JSON.parse('{"resourceGroupName":"rg","name":"ase","__proto__":{"admin":true}}');
    expect(() => guardToolInput(pollutedInput)).toThrow("Prototype pollution attempt rejected");
    const server = createMcpServer(client);
    const result = await server.callTool("ase_get", pollutedInput);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("red-team: CRLF / header injection", () => {
  test("rejects CRLF in auth tokens and custom headers", async () => {
    const { fetch } = mockFetch(() => json(ENVIRONMENT));
    const injected = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "token\r\nX-Evil: 1" });
    await expect(injected.getEnvironment(ENV_PARAMS)).rejects.toThrow("Invalid control character");
    const headerInjected = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Custom": "value\nX-Evil: 1" },
    });
    await expect(headerInjected.getEnvironment(ENV_PARAMS)).rejects.toThrow("Invalid control character");
  });

  test("rejects CRLF in query values", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/hostingEnvironments", {}, { $filter: "a\r\nSet-Cookie: x=1" })).toThrow(
      "Unsafe query parameter rejected"
    );
  });
});

describe("red-team: ReDoS / oversized payload / deep nesting", () => {
  test("rejects deeply nested and oversized MCP inputs without evaluating them", () => {
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 40; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    expect(() => guardToolInput(deep)).toThrow("Input nesting depth exceeded");
    expect(() => guardToolInput({ name: "x".repeat(10_000) })).toThrow("Input string exceeds the maximum allowed length");
    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 3_000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => guardToolInput(wide)).toThrow("Input exceeds the maximum allowed node count");
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => guardToolInput(cyclic)).toThrow("Cyclic input rejected");
  });

  test("Zod schemas bound string lengths so pathological input is rejected fast", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB_ID }));
    const started = Date.now();
    const result = await server.callTool("ase_get", {
      resourceGroupName: "rg",
      name: `${"a".repeat(2_000)}!`,
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
    const envName = MCP_TOOLS.find((tool) => tool.name === "ase_get")?.inputSchema;
    expect(envName?.safeParse({ resourceGroupName: "rg", name: "x".repeat(65) }).success).toBe(false);
  });

  test("rejects cyclic and oversized request bodies", async () => {
    const { fetch } = mockFetch(() => json(ENVIRONMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const cyclic: Record<string, unknown> = { location: "westus" };
    cyclic.self = cyclic;
    await expect(client.createOrUpdateEnvironment(ENV_PARAMS, cyclic)).rejects.toThrow("Cyclic payload rejected");
    const huge = { location: "westus", tags: { blob: "a".repeat(1_100_000) } };
    await expect(client.createOrUpdateEnvironment(ENV_PARAMS, huge)).rejects.toThrow(
      "Request payload exceeds the maximum allowed size"
    );
  });
});

describe("red-team: auth token leakage and refresh races", () => {
  test("redacts bearer tokens, JWTs and subscription ids from error text", () => {
    const jwt = "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
    const redacted = redactSecrets(`failed with Bearer super-secret-token and ${jwt} for subscriptionId=${SUB_ID}`);
    expect(redacted).not.toContain("super-secret-token");
    expect(redacted).not.toContain(jwt);
    expect(redacted).not.toContain(SUB_ID);
    expect(redacted).toContain("Bearer [REDACTED]");
  });

  test("does not leak the access token through ApiError messages or MCP tool results", async () => {
    const secret = "leaky-bearer-token-value";
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: `bad token ${secret}` }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: secret, maxRetries: 0 });
    const error = await client.getEnvironment(ENV_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
    }
    const server = createMcpServer(client);
    const result = await server.callTool("ase_get", { resourceGroupName: RESOURCE_GROUP, name: ENVIRONMENT_NAME });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(secret);
  });

  test("collapses concurrent refreshes into a single in-flight token request", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getEnvironment(ENV_PARAMS),
      client.getWorkerPool({ ...ENV_PARAMS, workerPoolName: WORKER_POOL }),
      client.listEnvironments(),
    ]);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a failing refresh clears the in-flight slot so later calls can retry", async () => {
    const { fetch } = mockFetch(() => json(ENVIRONMENT));
    let attempts = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered-token";
      },
    });
    await expect(client.getEnvironment(ENV_PARAMS)).rejects.toThrow("refresh failed");
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(attempts).toBe(2);
  });

  test("rejects malformed api-version values that could smuggle extra query parameters", async () => {
    const { fetch } = mockFetch(() => json(ENVIRONMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.getEnvironment(ENV_PARAMS, { apiVersion: "2016-09-01&admin=true" })).rejects.toThrow(
      "Invalid api-version value"
    );
    await expect(client.getEnvironment(ENV_PARAMS, { apiVersion: "../../secrets" })).rejects.toThrow(
      "Invalid api-version value"
    );
  });

  test("an injected filter value is encoded rather than interpreted as an extra parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listMetrics(ENV_PARAMS, { filter: "a&details=true" });
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("a&details=true");
    expect(calls[0]?.url.searchParams.get("details")).toBeNull();
  });
});
