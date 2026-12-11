import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createHardenedMcpServer } from "../src/mcp-hardened";
import { createMcpServer } from "../src/mcp";
import { redactSecrets, sanitizeHeaderValue, sanitizeJsonBody, sanitizePathParam } from "../src/security";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const PARAMS = { environmentName: "env1", resourceGroupName: "rg1" } as const;

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function recordingFetch(body: unknown = { name: "env1" }, status = 200): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
      method: init?.method ?? "GET",
      url: new URL(input instanceof Request ? input.url : String(input)),
    });
    return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" }, status });
  };
  return { calls, fetch: fetchImpl };
}

/** Hostile payloads built without suppression directives. */
const POLLUTION_JSON = '{"properties":{"__proto__":{"polluted":true}}}';
const CONSTRUCTOR_JSON = '{"properties":{"constructor":{"prototype":{"polluted":true}}}}';

describe("red team: SSRF and origin override", () => {
  test("refuses a base URL carrying userinfo credentials", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com", subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/providers/Microsoft.TimeSeriesInsights/operations")).toThrow("credentials");
  });

  test("refuses a non-http base URL and keeps requests on the configured origin", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://evil.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
    const { calls, fetch } = recordingFetch();
    const client = new OrchidClient({ baseUrl: "https://management.azure.com", fetch, subscriptionId: SUB_ID });
    await client.listOperations();
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.host).toBe("management.azure.com");
  });

  test("refuses an origin-override path template", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("//evil.test/path")).toThrow("Unsafe endpoint path template");
    expect(() => client.buildUrl("https://evil.test/path")).toThrow("Unsafe endpoint path template");
    expect(() => client.buildUrl("/x/../../y")).toThrow("Unsafe endpoint path template");
  });
});

describe("red team: path traversal", () => {
  test("refuses dot segments, encoded dot segments and encoded slashes", () => {
    for (const hostile of ["../../other", "..%2f..%2fother", "%2e%2e%2fsecret", "env/../other", "env\\other", "env%00x"]) {
      expect(() => sanitizePathParam(hostile)).toThrow();
    }
  });

  test("refuses traversal through the client path parameter", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "%2e%2e" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a%2fb" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("accepts a normal opaque segment and refuses separators", () => {
    expect(sanitizePathParam("rg_1.name")).toBe("rg_1.name");
    expect(sanitizePathParam("rg(1)")).toBe("rg(1)");
    expect(() => sanitizePathParam("rg 1")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("rg?x=1")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("rg#frag")).toThrow("Unsafe path parameter");
  });
});

describe("red team: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype in request bodies", () => {
    const polluted = JSON.parse(POLLUTION_JSON) as unknown;
    expect(() => sanitizeJsonBody(polluted)).toThrow("Forbidden property name");
    const constructorPolluted = JSON.parse(CONSTRUCTOR_JSON) as unknown;
    expect(() => sanitizeJsonBody(constructorPolluted)).toThrow("Forbidden property name");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("SDK request rejects a polluted body before any network call", async () => {
    const { calls, fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = JSON.parse(POLLUTION_JSON) as unknown as { properties: Record<string, string> };
    await expect(client.updateEnvironment(PARAMS, body)).rejects.toThrow("Forbidden property name");
    expect(calls).toHaveLength(0);
  });

  test("MCP server refuses a polluted tool payload", async () => {
    const { calls, fetch } = recordingFetch();
    const server = createHardenedMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const input = JSON.parse(
      `{"subscriptionId":"${SUB_ID}","resourceGroupName":"rg1","environmentName":"env1","parameters":${POLLUTION_JSON}}`
    ) as unknown;
    const result = await server.callTool("environments_update", input);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden property name");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF, NUL and control characters in header values", () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Injected: 1")).toThrow("control character");
    expect(() => sanitizeHeaderValue("value\nX-Injected: 1")).toThrow("control character");
    expect(() => sanitizeHeaderValue("value\u0000")).toThrow("control character");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
  });

  test("client refuses a hostile custom header without sending a request", async () => {
    const { calls, fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Injected: 1" }, subscriptionId: SUB_ID });
    await expect(client.listOperations()).rejects.toThrow("control character");
    expect(calls).toHaveLength(0);
  });

  test("client refuses a hostile bearer token without sending a request", async () => {
    const { calls, fetch } = recordingFetch();
    const client = new OrchidClient({ accessToken: "evil\r\nX-Injected: 1", fetch, subscriptionId: SUB_ID });
    await expect(client.listOperations()).rejects.toThrow("control character");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("refuses deeply nested payloads", () => {
    let nested = "1";
    for (let i = 0; i < 40; i += 1) {
      nested = `{"a":${nested}}`;
    }
    expect(() => sanitizeJsonBody(JSON.parse(nested))).toThrow("nested too deeply");
  });

  test("refuses oversized payloads quickly", () => {
    const wide = { items: Array.from({ length: 30_000 }, () => ({ a: 1 })) };
    const started = Date.now();
    expect(() => sanitizeJsonBody(wide)).toThrow("Payload too large");
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("MCP schema validation of a very long string stays fast", () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB_ID }));
    const tool = server.tools.find((entry) => entry.name === "environments_get");
    if (!tool) {
      throw new Error("environments_get tool missing");
    }
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({
      environmentName: `${"a".repeat(200_000)}!`,
      resourceGroupName: "rg1",
      subscriptionId: SUB_ID,
    });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("red team: token leakage and refresh races", () => {
  test("redacts bearer tokens and keys from messages", () => {
    expect(redactSecrets("failed with Bearer abc.def.ghi")).toBe("failed with Bearer [REDACTED]");
    expect(redactSecrets('{"sharedAccessKey":"super-secret"}')).toBe('{"sharedAccessKey":"[REDACTED]"}');
    expect(redactSecrets("SharedAccessKey=super-secret&sig=xyz")).toBe(
      "SharedAccessKey=[REDACTED]&sig=[REDACTED]"
    );
  });

  test("ApiError never carries the bearer token", async () => {
    const { fetch } = recordingFetch({ code: "Unauthorized" }, 401);
    const client = new OrchidClient({ accessToken: "secret-token-value", fetch, maxRetries: 0, subscriptionId: SUB_ID });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("secret-token-value");
    }
  });

  test("a failing transport error carrying a bearer token is redacted", async () => {
    const client = new OrchidClient({
      accessToken: "secret-token-value",
      fetch: async () => {
        throw new Error("proxy rejected Authorization: Bearer secret-token-value");
      },
      maxRetries: 0,
      subscriptionId: SUB_ID,
    });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("secret-token-value");
    }
  });

  test("concurrent requests share exactly one refresh", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch();
    const client = createClient({
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
      fetch,
      subscriptionId: SUB_ID,
    });
    await Promise.all(Array.from({ length: 6 }, () => client.listOperations()));
    expect(refreshes).toBe(1);
  });
});
