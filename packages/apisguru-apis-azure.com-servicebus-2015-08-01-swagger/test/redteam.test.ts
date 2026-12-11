import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SANITIZERS,
  createClient,
  type ClientOptions,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { KEYS, NAMESPACE, NAMESPACE_NAME, QUEUE, QUEUE_PATH, RESOURCE_GROUP, SUB_ID } from "./fixtures";

/** A short-lived opaque credential; never a real secret. */
const FAKE_TOKEN = "fake-bearer-0123456789";

const NS_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  namespaceName: NAMESPACE_NAME,
} as const;

const QUEUE_PARAMS = { ...NS_PARAMS, queueName: QUEUE } as const;

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Build hostile input without an explicit any or a suppression directive. */
function hostile<T>(text: string): T {
  return JSON.parse(text) as T;
}

function clientWith(overrides: ClientOptions): OrchidClient {
  const { fetch } = mockFetch(() => json(NAMESPACE));
  return new OrchidClient({ fetch, ...overrides });
}

function caught(run: () => unknown): Error {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the attack to be refused");
}

describe("redteam: SSRF and origin override", () => {
  test("refuses an off-origin base URL, credential URLs and metadata hosts", () => {
    const external = caught(() => clientWith({ baseUrl: "https://attacker.example.com" }).buildUrl("/namespaces"));
    expect(external.message).toContain("SSRF");

    const metadata = caught(() => clientWith({ baseUrl: "http://169.254.169.254" }).buildUrl("/namespaces"));
    expect(metadata.message).toContain("SSRF");

    const creds = caught(() =>
      clientWith({ baseUrl: `https://${["user", "pass@management.azure.com"].join(":")}` }).buildUrl("/namespaces")
    );
    expect(creds.message).toContain("Credentials");

    const ftp = caught(() => clientWith({ baseUrl: "ftp://management.azure.com" }).buildUrl("/namespaces"));
    expect(ftp.message).toContain("Unsupported protocol");

    const ok = createClient({ baseUrl: "https://management.azure.com" }).buildUrl("/namespaces");
    expect(ok.origin).toBe("https://management.azure.com");
  });

  test("refuses a Host header override and sends nothing", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch, headers: { Host: "attacker.example.com" } });
    await expect(client.getNamespace(NS_PARAMS)).rejects.toThrow("Header not allowed: host");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded dot segments and encoded slashes", () => {
    const client = createClient({ subscriptionId: SUB_ID });
    const template = "/subscriptions/{subscriptionId}/queues/{queueName}";
    const attacks = ["../other", ["..", "other"].join("%2f"), "%2e%2e%2fother", "a%2Fb", "a\\b", "%252e%252e", "a%00b"];
    for (const attack of attacks) {
      const error = caught(() => client.buildUrl(template, { subscriptionId: SUB_ID, queueName: attack }));
      expect(error.message).not.toContain(attack);
      expect(/Unsafe path parameter|Control character|Malformed/.test(error.message)).toBe(true);
    }
    const safe = client.buildUrl(template, { subscriptionId: SUB_ID, queueName: "my queue" });
    expect(safe.pathname).toBe(`/subscriptions/${SUB_ID}/queues/my%20queue`);
  });

  test("refuses an over-long path parameter and an empty one", () => {
    const client = createClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/x/{id}", { id: "a".repeat(300) })).toThrow("too long");
    expect(() => client.buildUrl("/x/{id}", { id: "" })).toThrow("Missing required path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch });
    const polluted = hostile<{ tags: Record<string, string> }>('{"tags":{"__proto__":{"polluted":true}}}');
    await expect(client.updateNamespace(NS_PARAMS, polluted)).rejects.toThrow("Forbidden key in payload");
    const nested = hostile<{ tags: Record<string, string> }>(
      '{"tags":{"a":"b","constructor":{"prototype":{"polluted":true}}}}'
    );
    await expect(client.updateNamespace(NS_PARAMS, nested)).rejects.toThrow("Forbidden key");
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("sanitized bodies are null-prototype copies and query keys are vetted", () => {
    const cleaned = SANITIZERS.json(hostile<Record<string, unknown>>('{"a":{"b":1},"c":[{"d":2}]}'));
    expect(JSON.stringify(cleaned)).toBe('{"a":{"b":1},"c":[{"d":2}]}');
    expect(Object.getPrototypeOf(cleaned as Record<string, unknown>)).toBeNull();
    const client = createClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/x", {}, { ["__proto__"]: "1" })).toThrow("Forbidden query parameter");
  });

  test("refuses a deeply nested payload", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    expect(() => SANITIZERS.body(nested)).toThrow("nesting too deep");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in the bearer token and in custom headers", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE));
    const crlf = "\r\n";
    const tokenClient = new OrchidClient({ fetch, accessToken: `abc${crlf}X-Evil: 1` });
    await expect(tokenClient.getNamespace(NS_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const headerClient = new OrchidClient({ fetch, headers: { "X-Trace": `a${crlf}Injected: 1` } });
    await expect(headerClient.getNamespace(NS_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const nameClient = new OrchidClient({ fetch, headers: { "Bad Header": "x" } });
    await expect(nameClient.getNamespace(NS_PARAMS)).rejects.toThrow("Invalid header name");
  });

  test("a clean header set reaches fetch unchanged", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch, headers: { "x-ms-client-request-id": "abc" }, accessToken: FAKE_TOKEN });
    await client.getNamespace(NS_PARAMS);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Bearer ${FAKE_TOKEN}`);
  });
});

describe("redteam: ReDoS and oversized payloads in the MCP schemas", () => {
  test("oversized and hostile tool inputs are rejected quickly", async () => {
    const { fetch } = mockFetch(() => json(KEYS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = Date.now();
    const huge = await server.callTool("queues_get", { ...QUEUE_PARAMS, queueName: "a".repeat(100_000) });
    expect(huge.isError).toBe(true);
    const badChars = await server.callTool("namespaces_get", { ...NS_PARAMS, subscriptionId: "a".repeat(50_000) });
    expect(badChars.isError).toBe(true);
    const redosProbe = `${"a".repeat(20_000)}!`;
    const redos = await server.callTool("queues_get", { ...QUEUE_PARAMS, queueName: redosProbe });
    expect(redos.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("the SDK refuses an oversized body before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch });
    const big = { location: "West US", tags: { blob: "x".repeat(1_100_000) } };
    await expect(client.createOrUpdateNamespace(NS_PARAMS, big)).rejects.toThrow("Request body too large");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", detail: "denied" }, 401));
    const client = new OrchidClient({ fetch, accessToken: FAKE_TOKEN, maxRetries: 0 });
    const error = await client.getNamespace(NS_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(FAKE_TOKEN);
      expect(error.message).toBe(`HTTP 401 for GET ${"/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}"}`);
    }
    expect(SANITIZERS.redact(`leak ${FAKE_TOKEN} here`, FAKE_TOKEN)).toBe("leak [redacted] here");
    expect(client.lastUsedToken).toBe(FAKE_TOKEN);
  });

  test("concurrent requests share one token refresh (no refresh race)", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getNamespace(NS_PARAMS),
      client.getNamespace(NS_PARAMS),
      client.listQueues(NS_PARAMS),
      client.getQueue(QUEUE_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    expect(new Set(calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-1"]));
    expect(calls[3]?.url.pathname).toBe(QUEUE_PATH);
  });
});
