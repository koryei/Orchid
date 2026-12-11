import { describe, expect, test } from "bun:test";
import {
  ApiError,
  TimeSeriesInsightsClient,
  type EnvironmentCreateOrUpdateParameters,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { redactSecrets, sanitizeJson } from "../src/security";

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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const ENVIRONMENT = "env1";
const TOKEN = "eyJhbGciOiJIUzI1NiJ9.oauth-access-token-value";

describe("red team: SSRF and origin override", () => {
  test("rejects credential-bearing, insecure and query-bearing base URLs", () => {
    expect(() => new TimeSeriesInsightsClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "must not embed credentials"
    );
    expect(() => new TimeSeriesInsightsClient({ baseUrl: "http://management.azure.com" })).toThrow(
      "Insecure base URL"
    );
    expect(() => new TimeSeriesInsightsClient({ baseUrl: "https://management.azure.com/?next=evil.test" })).toThrow(
      "must not contain a query or fragment"
    );
    expect(() => new TimeSeriesInsightsClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new TimeSeriesInsightsClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("an absolute or protocol-relative path can never change the request origin", () => {
    const client = new TimeSeriesInsightsClient({});
    for (const hostile of ["https://evil.test/steal", "//evil.test/steal", "/\\evil.test/steal"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).toBe("management.azure.com");
    }
    expect(() => client.buildUrl("/providers", { redirect: "\r\nHost: evil.test" })).toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("red team: path traversal", () => {
  test("rejects dot segments in every encoding depth and separator form", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new TimeSeriesInsightsClient({ fetch });
    const hostile = ["..", ".", "../../etc/passwd", "%2e%2e", "%2e%2e%2f", "%252e%252e%252f", "..\\..\\windows", "a/../b"];
    for (const value of hostile) {
      await expect(client.getEnvironment(SUBSCRIPTION, RESOURCE_GROUP, value)).rejects.toThrow(
        "Path traversal segment rejected"
      );
    }
  });

  test("keeps benign values percent-encoded and rejects control characters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENVIRONMENT, location: "West US" }));
    const client = new TimeSeriesInsightsClient({ fetch });
    await client.getEnvironment(SUBSCRIPTION, RESOURCE_GROUP, "env 1?x=1#frag");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/env%201%3Fx%3D1%23frag")).toBe(true);
    await expect(client.getEnvironment(SUBSCRIPTION, RESOURCE_GROUP, "env\u0000name")).rejects.toThrow(
      "Control character in path parameter"
    );
  });
});

describe("red team: prototype pollution", () => {
  test("strips __proto__ and constructor keys from request bodies before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENVIRONMENT, location: "West US" }));
    const client = new TimeSeriesInsightsClient({ fetch });
    const polluted = JSON.parse(
      '{"location":"West US","sku":{"name":"S1","capacity":1},"properties":{"dataRetentionTime":"P1D"},' +
        '"__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as unknown as EnvironmentCreateOrUpdateParameters;
    await client.createOrUpdateEnvironment(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT, polluted);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.getOwnPropertyNames(sent)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const nested = sent.nested as Record<string, unknown>;
    expect(Object.getOwnPropertyNames(nested)).toEqual([]);
  });

  test("sanitises hostile response bodies and refuses unsafe MCP input", async () => {
    const { fetch } = mockFetch(() =>
      json(JSON.parse('{"value":[],"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'))
    );
    const client = new TimeSeriesInsightsClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Unsafe key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getOwnPropertyNames(sanitizeJson(JSON.parse('{"__proto__":{"x":1},"keep":2}')))).toEqual(["keep"]);

    const server = createMcpServer(client);
    const hostileInput = JSON.parse(
      `{"subscriptionId":"${SUBSCRIPTION}","resourceGroupName":"rg","environmentName":"env","accessPolicyName":"ap",` +
        '"body":{"properties":{"__proto__":{"roles":["Contributor"]}}}}'
    );
    const toolResult = await server.callTool("access_policies_create_or_update", hostileInput);
    expect(toolResult.isError).toBe(true);
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in the bearer token and in custom header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new TimeSeriesInsightsClient({ fetch, token: `${TOKEN}\r\nX-Admin: true`, maxRetries: 0 });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence");

    const header = new TimeSeriesInsightsClient({
      fetch,
      headers: { "X-Custom": "value\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(header.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects header names outside the RFC 7230 token grammar", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new TimeSeriesInsightsClient({ fetch, headers: { "Bad Header": "x" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid header name");
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("MCP path schemas bound length and refuse adversarial percent sequences quickly", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new TimeSeriesInsightsClient({ fetch }));
    const started = performance.now();
    const tooLong = await server.callTool("environments_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: "a%2f".repeat(400),
    });
    const percentBomb = await server.callTool("environments_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: "%2e%2e%2f".repeat(30),
    });
    const nestedPercent = await server.callTool("environments_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: "%252525252e%252525252e",
    });
    const elapsed = performance.now() - started;
    expect(tooLong.isError).toBe(true);
    expect(percentBomb.isError).toBe(true);
    expect(nestedPercent.content[0]?.text.length ?? 0).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(2000);
  });

  test("MCP body schemas reject deep nesting and node floods", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new TimeSeriesInsightsClient({ fetch }));
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 12; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    const deepResult = await server.callTool("event_sources_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENVIRONMENT,
      eventSourceName: "es1",
      body: { location: "West US", kind: "Microsoft.EventHub", properties: deep },
    });
    expect(deepResult.isError).toBe(true);

    const flood: Record<string, unknown> = {};
    for (let i = 0; i < 3000; i += 1) {
      flood[`k${i}`] = i;
    }
    const floodResult = await server.callTool("event_sources_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENVIRONMENT,
      eventSourceName: "es1",
      body: { location: "West US", kind: "Microsoft.EventHub", properties: flood },
    });
    expect(floodResult.isError).toBe(true);
  });

  test("deeply nested response bodies are refused instead of overflowing the stack", async () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    const { fetch } = mockFetch(() => json(nested));
    const client = new TimeSeriesInsightsClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Payload nesting too deep");
  });
});

describe("red team: token leakage and OAuth refresh races", () => {
  test("error messages and MCP tool results never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new TimeSeriesInsightsClient({ fetch, token: TOKEN, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.status).toBe(401);
    }
    const server = createMcpServer(client);
    const toolResult = await server.callTool("environments_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENVIRONMENT,
    });
    expect(toolResult.isError).toBe(true);
    expect(toolResult.content[0]?.text ?? "").not.toContain(TOKEN);
    expect(redactSecrets(`failed with Bearer ${TOKEN} and ${TOKEN}`, TOKEN)).not.toContain(TOKEN);
  });

  test("concurrent requests share exactly one in-flight OAuth refresh", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = new TimeSeriesInsightsClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        const issued = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `rotated-token-${issued}`;
      },
    });
    await Promise.all([1, 2, 3, 4, 5].map(() => client.listOperations()));
    expect(refreshes).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer rotated-token-1");
    }
    await client.listOperations();
    expect(refreshes).toBe(2);
  });
});
