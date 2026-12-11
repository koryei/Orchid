import { describe, expect, test } from "bun:test";
import { RemediationsClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { MAX_JSON_DEPTH, MAX_QUERY_VALUE_LENGTH, assertPlainJson, redactSecrets } from "../src/guard";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const REMEDIATION = "storageRemediation";
const TOKEN = "super-secret-bearer-token";
const CRLF = String.fromCharCode(13, 10);
const LF = String.fromCharCode(10);

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function oneShotFetch(response: () => Response): FetchLike {
  return async () => response();
}

describe("red-team: SSRF and origin override", () => {
  test("a path parameter cannot rewrite the request origin", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    await client.getAtResource("subscriptions/@evil.test/x", REMEDIATION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname.startsWith("/subscriptions/")).toBe(true);
  });

  test("protocol-relative and credential-bearing base URLs are refused", () => {
    const hostile = [
      "//evil.test",
      "https://user:pass@evil.test",
      "file:///etc/passwd",
      `https://evil.test\\@x`,
      "ftp://example.test",
      "javascript:alert(1)",
    ];
    for (const baseUrl of hostile) {
      expect(() => new RemediationsClient({ baseUrl })).toThrow();
    }
    expect(() => createClient({ baseUrl: "ftp://example.test" })).toThrow("Unsupported protocol");
  });

  test("buildUrl rejects a protocol-relative path", () => {
    expect(() => createClient().buildUrl("//evil.test/steal")).toThrow("Unsafe request path rejected");
  });
});

describe("red-team: path traversal", () => {
  const hostile = [
    "../../etc/passwd",
    "..%2f..%2fsecrets",
    "%2e%2e/%2e%2e/admin",
    "a/./b/../c",
    "C:\\windows\\system32",
    `a${String.fromCharCode(0)}b`,
  ];

  test("every hostile path parameter is refused before any request", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    for (const value of hostile) {
      await expect(client.getAtSubscription(SUBSCRIPTION, value)).rejects.toThrow(/rejected/);
      await expect(client.getAtResourceGroup(SUBSCRIPTION, value, REMEDIATION)).rejects.toThrow(/rejected/);
    }
    expect(calls).toHaveLength(0);
  });

  test("encoded traversals never reach the wire", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    await client.getAtResource("subscriptions/%2e%2e/x", REMEDIATION).catch(() => undefined);
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: prototype pollution", () => {
  test("polluted JSON bodies are refused", async () => {
    const { fetch } = recordingFetch();
    const client = createClient({ fetch });
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.createOrUpdateAtSubscription(SUBSCRIPTION, REMEDIATION, payload)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are refused by the guard", () => {
    const payload = JSON.parse('{"constructor":{"prototype":{"admin":true}}}') as unknown;
    expect(() => assertPlainJson(payload)).toThrow(/rejected/);
    expect(() => assertPlainJson({ ok: 1, nested: [{ safe: true }] })).not.toThrow();
  });

  test("MCP schemas reject pollution keys in strict objects", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Remediations_CreateOrUpdateAtSubscription");
    if (!tool) {
      throw new Error("tool missing");
    }
    const polluted = JSON.parse(
      '{"subscriptionId":"s","remediationName":"r","body":{"properties":{"__proto__":{"x":1}}}}'
    ) as unknown;
    expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("tokens and custom headers carrying CRLF are refused", async () => {
    const { fetch } = recordingFetch();
    const injected = `abc${CRLF}X-Injected: 1`;
    await expect(createClient({ fetch, token: injected }).getAtSubscription(SUBSCRIPTION, REMEDIATION)).rejects.toThrow(
      "Invalid header value for Authorization"
    );
    await expect(
      createClient({ fetch, headers: { "X-Trace": injected } }).getAtSubscription(SUBSCRIPTION, REMEDIATION)
    ).rejects.toThrow("Invalid header value for X-Trace");
  });

  test("query values with control characters are refused", async () => {
    const { fetch } = recordingFetch();
    const client = createClient({ fetch });
    await expect(client.listForSubscription(SUBSCRIPTION, { filter: `a${LF}b` })).rejects.toThrow(
      "Unsafe query value rejected"
    );
  });
});

describe("red-team: ReDoS and resource exhaustion", () => {
  test("deeply nested payloads are refused quickly", async () => {
    const { fetch } = recordingFetch();
    const client = createClient({ fetch });
    const root: Record<string, unknown> = {};
    let cursor = root;
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    expect(() => assertPlainJson(root)).toThrow("Payload nesting too deep");
    await expect(client.createOrUpdateAtSubscription(SUBSCRIPTION, REMEDIATION, root)).rejects.toThrow(
      "Payload nesting too deep"
    );
  });

  test("oversized path and query values are refused in bounded time", async () => {
    const { fetch } = recordingFetch();
    const client = createClient({ fetch });
    const started = Date.now();
    await expect(client.getAtSubscription("a".repeat(5000), REMEDIATION)).rejects.toThrow("too long");
    await expect(
      client.listForSubscription(SUBSCRIPTION, { filter: "x".repeat(MAX_QUERY_VALUE_LENGTH + 1) })
    ).rejects.toThrow("Query value too long");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP schemas bound string and array sizes", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Remediations_ListForSubscription");
    if (!tool) {
      throw new Error("tool missing");
    }
    const longFilter = { subscriptionId: "s", filter: "x".repeat(MAX_QUERY_VALUE_LENGTH + 1) };
    expect(tool.inputSchema.safeParse(longFilter).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "s", top: 10_000_000 }).success).toBe(false);
  });
});

describe("red-team: credential leakage", () => {
  test("error messages never contain the bearer token", async () => {
    const client = createClient({
      fetch: oneShotFetch(() => new Response(JSON.stringify({ error: { message: `bad ${TOKEN}` } }), { status: 500 })),
      token: TOKEN,
      maxRetries: 0,
    });
    const error = await client.getAtSubscription(SUBSCRIPTION, REMEDIATION).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(TOKEN);
  });

  test("transport failures are scrubbed and MCP tool errors stay clean", async () => {
    const client = createClient({
      fetch: oneShotFetch(() => {
        throw new Error(`socket closed while sending ${TOKEN}`);
      }),
      token: TOKEN,
      maxRetries: 0,
    });
    const error = await client.getAtSubscription(SUBSCRIPTION, REMEDIATION).catch((err: unknown) => err);
    expect((error as Error).message).toContain("[redacted]");
    expect((error as Error).message).not.toContain(TOKEN);

    const result = await createMcpServer(client).callTool("remediations_get_at_subscription", {
      subscriptionId: SUBSCRIPTION,
      remediationName: REMEDIATION,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("redactSecrets removes every known secret occurrence", () => {
    expect(redactSecrets(`a ${TOKEN} b ${TOKEN}`, [TOKEN])).toBe("a [redacted] b [redacted]");
  });

  test("concurrent refreshes share one in-flight token exchange", async () => {
    let token = "token-v1";
    let refreshCount = 0;
    let inFlight: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (inFlight !== null) {
        return inFlight;
      }
      inFlight = (async (): Promise<string> => {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 1));
        token = token === "token-v1" ? "token-v2" : "token-v1";
        inFlight = null;
        return token;
      })();
      return inFlight;
    };
    const results = await Promise.all(Array.from({ length: 5 }, () => refresh()));
    expect(refreshCount).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(results[0]).toBe(token);
  });
});
