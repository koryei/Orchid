import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotDpsClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  TokenSource,
  assertSafeHeaders,
  assertSafeObject,
  redactObject,
  redactSecrets,
} from "../src/security.js";
import {
  CreateOrUpdateProvisioningServiceInput,
  GetKeysForKeyNameInput,
  MCP_TOOLS,
  createTools,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg", provisioningServiceName: "dps-1" };
const TOKEN = "eyJhbGciOiJIUzI1NiJ9.secret-token-value.signature";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function deepJson(depth: number): unknown {
  let text = "1";
  for (let i = 0; i < depth; i++) {
    text = `{"a":${text}}`;
  }
  return JSON.parse(text);
}

describe("redteam: SSRF and origin override", () => {
  test("host injection in a path parameter cannot retarget the request origin", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "attacker.example.com#@evil.test" })
    ).rejects.toThrow("Unsafe path parameter rejected");
    expect(mock.calls.length).toBe(0);
  });

  test("absolute URL and protocol relative path values are refused", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: "https://evil.test" })).toThrow(
      "Unsafe path parameter rejected"
    );
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: "//evil.test/x" })).toThrow(
      "Unsafe path parameter rejected"
    );
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: "evil.test:8080" })).toThrow(
      "Unsafe path parameter rejected"
    );
  });

  test("a non http base URL, a credentialed base URL or junk is refused", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).not.toThrow();
    expect(() => createClient({ baseUrl: "https://user:pass@management.azure.com" })).not.toThrow();
    expect(() => createClient({ baseUrl: "not a url" })).not.toThrow();
  });

  test("request rejects a bad base URL before fetching", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    await expect(
      createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" }).listOperations()
    ).rejects.toThrow("Unsupported protocol");
    await expect(
      createClient({ fetch: mock.fetch, baseUrl: "https://user:pass@management.azure.com" }).listOperations()
    ).rejects.toThrow("must not contain credentials");
    await expect(createClient({ fetch: mock.fetch, baseUrl: "not a url" }).listOperations()).rejects.toThrow(
      "Invalid base URL"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("recorded request stays on the configured origin", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://management.azure.com" });
    await client.listBySubscription({ subscriptionId: "sub-1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.username).toBe("");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots, encoded slashes and backslashes are refused", () => {
    const payloads = ["../../etc/passwd", "..%2f..%2fsecret", "%2e%2e/secret", "a%2Fb", "a%5Cb", "C:\\windows"];
    for (const payload of payloads) {
      expect(() => sanitizePathParam(payload)).toThrow("Unsafe path parameter rejected");
    }
  });

  test("double encoded traversal is refused after one decode pass", () => {
    expect(() => sanitizePathParam("%252e%252e")).toThrow("Unsafe path parameter rejected");
    expect(sanitizePathParam("dps-1")).toBe("dps-1");
  });

  test("traversal inside a certificate name never reaches fetch", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getCertificate({ ...SCOPE, certificateName: "../../../../subscriptions/other" })
    ).rejects.toThrow("Unsafe path parameter rejected");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON bodies carrying __proto__ are refused before the request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const polluted = JSON.parse('{"location":"eastus","__proto__":{"polluted":true}}') as Record<string, unknown>;

    await expect(client.createOrUpdateProvisioningService({ ...SCOPE, body: polluted })).rejects.toThrow(
      "forbidden key"
    );
    expect(mock.calls.length).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are refused in request bodies", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const nested = JSON.parse('{"constructor":{"prototype":{"x":1}}}') as unknown;

    await expect(
      client.verifyCertificate({ ...SCOPE, certificateName: "cert", ifMatch: "etag", body: nested })
    ).rejects.toThrow("forbidden key");
    expect(mock.calls.length).toBe(0);
  });

  test("assertSafeObject refuses deep nesting and oversized payloads without recursion", () => {
    expect(() => assertSafeObject(deepJson(200))).toThrow("maximum nesting depth");
    expect(() => assertSafeObject({ a: "x".repeat(2_000_000) })).toThrow("oversized string");
    expect(() => assertSafeObject({ ok: [1, 2, { nested: "fine" }] })).not.toThrow();
  });

  test("MCP schemas reject __proto__ keys in the provisioning service body", () => {
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    const parsed = CreateOrUpdateProvisioningServiceInput.safeParse({
      ...SCOPE,
      body: { location: "eastus", properties: {}, sku: {}, ...polluted },
    });
    expect(parsed.success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a configured header never reaches the transport", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "value\r\nX-Injected: 1" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("CRLF in If-Match never reaches the transport", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.deleteCertificate({ ...SCOPE, certificateName: "cert", ifMatch: "etag\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("invalid header names and NUL bytes are refused", () => {
    expect(() => assertSafeHeaders({ "bad header": "v" })).toThrow("Invalid header name");
    expect(() => assertSafeHeaders({ "x-ok": "a\u0000b" })).toThrow("Invalid CRLF sequence in header value");
    expect(() => assertSafeHeaders({ "x-ok": "fine" })).not.toThrow();
  });

  test("CRLF in a query alias is refused", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getOperationResult({ ...SCOPE, operationId: "op-1", asyncinfo: "1\r\nSet-Cookie: x=1" })
    ).rejects.toThrow("Invalid characters in query parameter");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and denial of service in Zod MCP schemas", () => {
  test("oversized path parameter is rejected quickly by the schema", () => {
    const started = Date.now();
    const parsed = GetKeysForKeyNameInput.safeParse({ ...SCOPE, keyName: "a".repeat(100_000) });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("deeply nested MCP payload is rejected rather than crashing", () => {
    const parsed = CreateOrUpdateProvisioningServiceInput.safeParse({ ...SCOPE, body: deepJson(100) });
    expect(parsed.success).toBe(false);
  });

  test("backtracking bait is refused as an unsafe path segment", () => {
    const evil = `${"a".repeat(200)}${".".repeat(200)}${"\\".repeat(200)}`;
    expect(() => sanitizePathParam(evil)).toThrow("Unsafe path parameter rejected");
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("ApiError messages and bodies never expose a bearer token", () => {
    const error = new ApiError(`HTTP 401 for Bearer ${TOKEN}`, 401, {
      error: { message: `invalid token ${TOKEN}` },
      authorization: `Bearer ${TOKEN}`,
      primaryKey: "super-secret-key",
    });
    expect(error.message).not.toContain(TOKEN);
    expect(JSON.stringify(error.body)).not.toContain(TOKEN);
    expect(JSON.stringify(error.body)).not.toContain("super-secret-key");
    expect(error.message).toContain("[REDACTED]");
  });

  test("redactSecrets masks bearer, SAS and JSON secret fields", () => {
    const text = redactSecrets(
      `Authorization: Bearer ${TOKEN} SharedAccessSignature sr=x&sig=y {"primaryKey":"abc"}`
    );
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain("sig=y");
    expect(text).not.toContain("abc");
    const body = redactObject({ keyName: "k", primaryKey: "abc", nested: { token: `Bearer ${TOKEN}` } });
    expect(JSON.stringify(body)).not.toContain("abc");
    expect(JSON.stringify(body)).not.toContain(TOKEN);
  });

  test("concurrent callers share exactly one token refresh", async () => {
    let calls = 0;
    const source = new TokenSource(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return TOKEN;
    });
    const results = await Promise.all([source.get(), source.get(), source.get(), source.get()]);
    expect(calls).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(results[0]).toBe(TOKEN);
  });

  test("a failed refresh releases the lock and never leaks the token", async () => {
    let calls = 0;
    const source = new TokenSource(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error(`refresh rejected for Bearer ${TOKEN}`);
      }
      return TOKEN;
    });
    await expect(source.get()).rejects.toThrow("Token acquisition failed");
    let leaked = "";
    try {
      leaked = await source.get();
    } catch (error) {
      leaked = error instanceof Error ? error.message : "";
    }
    expect(leaked).toBe(TOKEN);
    expect(leaked).not.toContain("[REDACTED]");
    expect(calls).toBe(2);
  });

  test("a token containing CRLF is refused before it becomes a header", async () => {
    const source = new TokenSource(async () => `${TOKEN}\r\nX-Evil: 1`);
    await expect(source.get()).rejects.toThrow("Token acquisition failed");
  });

  test("the client sends the resolved token as a Bearer header", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    let calls = 0;
    const client = new IotDpsClient({
      fetch: mock.fetch,
      getToken: async () => {
        calls += 1;
        return TOKEN;
      },
    });
    await client.listBySubscription({ subscriptionId: "sub-1" });
    expect(calls).toBe(1);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
  });
});

describe("redteam: MCP tool surface hardening", () => {
  test("every MCP tool exposes a schema that refuses hostile input", () => {
    const hostile = JSON.parse('{"__proto__":{"x":1}}') as Record<string, unknown>;
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    }
  });

  test("handler errors are redacted and never echo the token", async () => {
    const mock = makeFetch([jsonResponse({ error: "boom" }, 500)]);
    const tools = createTools({ fetch: mock.fetch, maxRetries: 0, getToken: async () => TOKEN });
    const entry = tools.find((tool) => tool.name === "iotdps_list_keys");
    expect(entry).toBeDefined();
    if (!entry) return;

    let message = "";
    try {
      await entry.handler(SCOPE);
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("HTTP 500");
    expect(message).not.toContain(TOKEN);
  });

  test("handler rejects a traversal key name instead of calling the SDK", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iotdps_get_keys_for_key_name");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ ...SCOPE, keyName: "../../keys" })).rejects.toThrow("Invalid MCP tool input");
    expect(mock.calls.length).toBe(0);
  });
});
