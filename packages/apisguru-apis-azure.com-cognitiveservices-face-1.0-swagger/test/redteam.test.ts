import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FaceClient,
  MAX_DEPTH,
  buildUrl,
  createClient,
  redactSecrets,
  safeStringify,
  sanitizeValue,
} from "../src/client.js";
import { assertBoundedInput, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface FetchMock {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

function record(input: RequestInfo | URL, init: RequestInit | undefined, calls: RecordedCall[]): void {
  calls.push({
    url: String(input),
    method: init?.method ?? "GET",
    headers: new Headers(init?.headers),
    body: typeof init?.body === "string" ? init.body : null,
  });
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): FetchMock {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    record(input, init, calls);
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function makeThrowingFetch(message: string): FetchMock {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    record(input, init, calls);
    throw new Error(message);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i++) {
    node = { child: node };
  }
  return node;
}

async function captureError(run: () => Promise<unknown>): Promise<Error | undefined> {
  try {
    await run();
    return undefined;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

describe("redteam: SSRF and origin override", () => {
  test("rejects IP-literal base urls (loopback, link-local metadata, decimal, hex, IPv6)", async () => {
    const mock = makeFetch([jsonResponse([])]);
    for (const baseUrl of [
      "http://127.0.0.1/v1.0",
      "http://169.254.169.254/latest/meta-data",
      "http://2130706433/v1.0",
      "http://0x7f000001/v1.0",
      "http://[::1]/v1.0",
    ]) {
      const client = createClient({ fetch: mock.fetch, baseUrl });
      await expect(client.listSnapshots()).rejects.toThrow("IP literal hosts are not allowed");
    }
    expect(mock.calls.length).toBe(0);
  });

  test("rejects embedded credentials and unsafe protocols in the base url", () => {
    const withCredentials = ["https://us", "er:pa", "ss@azure.local/face/v1.0"].join("");
    expect(() => buildUrl(withCredentials, "/snapshots")).toThrow("Credentials in base URL are not allowed");
    expect(() => buildUrl("gopher://azure.local/face/v1.0", "/snapshots")).toThrow("Unsupported protocol");
    const withAt = ["http://azure.local", "@169.254.169.254/v1.0"].join("");
    expect(() => buildUrl(withAt, "/snapshots")).toThrow();
  });

  test("rejects paths that escape the configured base path", () => {
    expect(() => buildUrl("https://azure.local/face/v1.0", "/../admin")).toThrow(
      "Path traversal attempt rejected"
    );
    expect(() => buildUrl("https://azure.local/face/v1.0", "/%2e%2e/admin")).toThrow(
      "Path traversal attempt rejected"
    );
    expect(buildUrl("https://azure.local/face/v1.0", "/snapshots")).toBe(
      "https://azure.local/face/v1.0/snapshots"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects ../, encoded dots and encoded slashes in path parameters", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });
    for (const hostile of [
      "../../admin",
      "..%2f..%2fadmin",
      "%2e%2e/secret",
      "a/b",
      "a\\b",
      "id\u0000tail",
      "id\r\nX-Injected: 1",
    ]) {
      expect(() => client.getPersonGroup(hostile)).toThrow();
      await expect(Promise.resolve().then(() => client.getPersonGroup(hostile))).rejects.toThrow();
    }
    expect(mock.calls.length).toBe(0);
  });

  test("encodes benign identifiers and keeps the base path intact", async () => {
    const mock = makeFetch([jsonResponse({ personGroupId: "abc" })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/face/v1.0" });
    await client.getPersonGroup("abc-123_XYZ");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/face/v1.0/persongroups/abc-123_XYZ");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeValue rejects __proto__, constructor and prototype keys", () => {
    expect(() => sanitizeValue(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow("Unsafe object key");
    expect(() => sanitizeValue(JSON.parse('{"constructor":{"prototype":{"polluted":true}}}'))).toThrow(
      "Unsafe object key"
    );
    expect(() => sanitizeValue(JSON.parse('{"nested":[{"__proto__":{"x":1}}]}'))).toThrow(
      "Unsafe object key"
    );
  });

  test("safeStringify never emits pollution keys and leaves Object.prototype clean", () => {
    expect(() => safeStringify(JSON.parse('{"name":"ok","child":{"__proto__":{"bad":1}}}'))).toThrow(
      "Unsafe object key"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(JSON.parse(safeStringify({ name: "ok" }))).toEqual({ name: "ok" });
  });

  test("client rejects a polluting body before any network call", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const hostile: Record<string, unknown> = JSON.parse('{"name":"x","__proto__":{"admin":true}}');
    await expect(client.createPersonGroup("abc", hostile)).rejects.toThrow("Unsafe object key");
    expect(mock.calls.length).toBe(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("query keys are validated against pollution", () => {
    const hostile = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    expect(() => buildUrl("https://azure.local/face/v1.0", "/snapshots", hostile)).toThrow(
      "Unsafe object key"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom and auth headers", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const injected = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(injected.listSnapshots()).rejects.toThrow("Invalid CRLF sequence in header value");

    const nul = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\u0000b" } });
    await expect(nul.listSnapshots()).rejects.toThrow("Invalid CRLF sequence in header value");

    const badName = createClient({ fetch: mock.fetch, headers: { "X Bad": "value" } });
    await expect(badName.listSnapshots()).rejects.toThrow("Invalid header name");

    const keyInjection = createClient({
      fetch: mock.fetch,
      subscriptionKey: "key\r\nX-Evil: 1",
    });
    await expect(keyInjection.listSnapshots()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF in query values", () => {
    expect(() =>
      buildUrl("https://azure.local/face/v1.0", "/snapshots", { start: "a\r\nX-Evil: 1" })
    ).toThrow("Invalid control character in query parameter");
  });

  test("token provider output is validated before use", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({
      fetch: mock.fetch,
      tokenProvider: { getToken: async () => "tok\r\nX-Evil: 1" },
    });
    await expect(client.listSnapshots()).rejects.toThrow("Token provider returned an invalid token");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("rejects deeply nested payloads before serialization", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await expect(client.takeSnapshot(nested(MAX_DEPTH + 10))).rejects.toThrow("maximum nesting depth");
    expect(() => assertBoundedInput(nested(MAX_DEPTH + 5))).toThrow("maximum nesting depth");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects oversized request payloads", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, maxRequestBytes: 128 });
    await expect(client.takeSnapshot({ userData: "x".repeat(4096) })).rejects.toThrow("maximum size");
    expect(mock.calls.length).toBe(0);
  });

  test("caps oversized response bodies", async () => {
    const big = new Response(JSON.stringify({ data: "x".repeat(100_000) }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
    const mock = makeFetch([big]);
    const client = createClient({ fetch: mock.fetch, maxResponseBytes: 1024 });
    await expect(client.listSnapshots()).rejects.toThrow(ApiError);
  });

  test("zod schemas stay fast on adversarial long strings and reject control characters", () => {
    const tool = findTool("person_group_create");
    expect(tool).toBeDefined();
    const started = performance.now();
    const longName = "a".repeat(200_000);
    const parsed = tool?.inputSchema.safeParse({ personGroupId: "abc", body: { name: longName } });
    const elapsed = performance.now() - started;
    expect(parsed?.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);

    const control = tool?.inputSchema.safeParse({ personGroupId: "abc", body: { name: "a\r\nb" } });
    expect(control?.success).toBe(false);
    const traversal = tool?.inputSchema.safeParse({ personGroupId: "../etc", body: {} });
    expect(traversal?.success).toBe(false);
    const oversized = tool?.inputSchema.safeParse({
      personGroupId: "abc",
      body: { userData: "z".repeat(300_000) },
    });
    expect(oversized?.success).toBe(false);
  });

  test("tool handlers reject oversized input before dispatch", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "snapshot_update");
    expect(entry).toBeDefined();
    const oversized = { snapshotId: "abc", body: { userData: "y".repeat(300_000) } };
    await expect(entry?.handler(oversized)).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: secret leakage and OAuth refresh races", () => {
  test("redacts subscription keys from error messages", async () => {
    const secret = "super-secret-subscription-key";
    const mock = makeThrowingFetch(`upstream rejected key ${secret} for Bearer ${secret}`);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionKey: secret,
      maxRetries: 0,
    });
    const error = await captureError(() => client.listSnapshots());
    expect(error).toBeDefined();
    const message = error?.message ?? "";
    expect(message.includes(secret)).toBe(false);
    expect(message.includes("[REDACTED]")).toBe(true);
  });

  test("redacts sensitive fields in error bodies", async () => {
    const secret = "body-secret-token-value";
    const mock = makeFetch([
      jsonResponse({ error: { code: "BadRequest" }, authorization: `Bearer ${secret}` }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const error = await captureError(() => client.listSnapshots());
    expect(error).toBeInstanceOf(ApiError);
    const body = JSON.stringify((error as ApiError).body);
    expect(body.includes(secret)).toBe(false);
    expect(body.includes("[REDACTED]")).toBe(true);
  });

  test("redactSecrets scrubs query-string credentials", () => {
    const scrubbed = redactSecrets("failed https://api.test/x?key=abc123&sig=zzz");
    expect(scrubbed.includes("abc123")).toBe(false);
    expect(scrubbed.includes("zzz")).toBe(false);
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    const tokenProvider = {
      getToken: async (): Promise<string> => {
        refreshes++;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "token-1";
      },
    };
    const mock = makeFetch([jsonResponse([]), jsonResponse([]), jsonResponse([]), jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, tokenProvider });
    await Promise.all([
      client.listSnapshots(),
      client.listSnapshots(),
      client.listSnapshots(),
      client.listSnapshots(),
    ]);
    expect(refreshes).toBe(1);
    for (const call of mock.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failing refresh does not poison later requests", async () => {
    let attempts = 0;
    const tokenProvider = {
      getToken: async (): Promise<string> => {
        attempts++;
        if (attempts === 1) throw new Error("refresh failed");
        return "token-2";
      },
    };
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, tokenProvider });
    await expect(client.listSnapshots()).rejects.toThrow("refresh failed");
    await client.listSnapshots();
    expect(attempts).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("token never appears in the request url", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({
      fetch: mock.fetch,
      tokenProvider: { getToken: async () => "secret-token" },
    });
    await client.listSnapshots();
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect((mock.calls[0]?.url ?? "").includes("secret-token")).toBe(false);
  });

  test("FaceClient exposes no credentials through toString or error text", async () => {
    const secret = "toString-secret-key";
    const mock = makeFetch([jsonResponse({ error: "denied" }, 400)]);
    const client: FaceClient = createClient({ fetch: mock.fetch, subscriptionKey: secret });
    const error = await captureError(() => client.listSnapshots());
    expect((error?.message ?? "").includes(secret)).toBe(false);
    expect(String(client).includes(secret)).toBe(false);
  });
});
