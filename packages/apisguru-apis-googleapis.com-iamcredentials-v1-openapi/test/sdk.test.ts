import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IamCredentialsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GenerateAccessTokenInput,
  GenerateIdTokenInput,
  MCP_TOOLS,
  SignBlobInput,
  SignJwtInput,
  createGenerateAccessTokenTool,
  createSignJwtTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body?: string;
}

const NAME = "projects/-/serviceAccounts/sa@example.iam.gserviceaccount.com";

const ACCESS_TOKEN_SAMPLE = {
  accessToken: "ya29.sample-token",
  expireTime: "2025-01-01T00:00:00Z",
};

const ID_TOKEN_SAMPLE = { token: "eyJhbGciOiJSUzI1NiJ9.sample.sig" };
const SIGN_BLOB_SAMPLE = { keyId: "key-1", signedBlob: "c2lnbmF0dXJl" };
const SIGN_JWT_SAMPLE = { keyId: "key-2", signedJwt: "eyJhbGciOiJSUzI1NiJ9.payload.sig" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all four OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "POST /v1/{name}:generateAccessToken",
      "POST /v1/{name}:generateIdToken",
      "POST /v1/{name}:signBlob",
      "POST /v1/{name}:signJwt",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId).toStartWith("iamcredentials.projects.serviceAccounts.");
    }
  });

  test("MCP_TOOLS covers all four OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(4);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("POST");
      expect(tool.path.startsWith("/v1/{name}:")).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    const covered = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkCovered = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(covered).toEqual(sdkCovered);
  });
});

describe("IamCredentialsClient", () => {
  test("generateAccessToken posts to the expanded path with body and query", async () => {
    const mock = makeFetch([jsonResponse(ACCESS_TOKEN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.generateAccessToken({
      name: NAME,
      prettyPrint: true,
      quotaUser: "worker-1",
      body: { lifetime: "3600s", scope: ["https://www.googleapis.com/auth/cloud-platform"] },
    });

    expect(result.accessToken).toBe("ya29.sample-token");
    expect(result.expireTime).toBe("2025-01-01T00:00:00Z");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://iamcredentials.googleapis.com");
    expect(url.pathname).toBe(
      `/v1/projects/-/serviceAccounts/${encodeURIComponent("sa@example.iam.gserviceaccount.com")}:generateAccessToken`
    );
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      lifetime: "3600s",
      scope: ["https://www.googleapis.com/auth/cloud-platform"],
    });
  });

  test("generateIdToken posts the audience and delegation chain", async () => {
    const mock = makeFetch([jsonResponse(ID_TOKEN_SAMPLE)]);
    const client = new IamCredentialsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.generateIdToken({
      name: NAME,
      xgafv: "2",
      body: { audience: "https://example.test", includeEmail: true, delegates: [NAME] },
    });

    expect(result.token).toBe("eyJhbGciOiJSUzI1NiJ9.sample.sig");
    const call = mock.calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(JSON.parse(call?.body ?? "{}").audience).toBe("https://example.test");
  });

  test("signBlob and signJwt return their signed payloads", async () => {
    const mock = makeFetch([jsonResponse(SIGN_BLOB_SAMPLE), jsonResponse(SIGN_JWT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    const blob = await client.signBlob({ name: NAME, body: { payload: "aGVsbG8=" } });
    const jwt = await client.signJwt({ name: NAME, body: { payload: '{"sub":"user@example.com"}' } });

    expect(blob.signedBlob).toBe("c2lnbmF0dXJl");
    expect(blob.keyId).toBe("key-1");
    expect(jwt.signedJwt).toBe("eyJhbGciOiJSUzI1NiJ9.payload.sig");
    const urls = mock.calls.map((call) => new URL(call.url).pathname);
    expect(urls[0]?.endsWith(":signBlob")).toBe(true);
    expect(urls[1]?.endsWith(":signJwt")).toBe(true);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SIGN_BLOB_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.signBlob({ name: NAME, body: { payload: "aGVsbG8=" } });

    expect(result.keyId).toBe("key-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SIGN_JWT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.signJwt({ name: NAME, body: { payload: "{}" } });

    expect(result.keyId).toBe("key-2");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 403 } }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.generateAccessToken({ name: NAME })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.signBlob({ name: NAME })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal, empty segments and CRLF in the resource name", async () => {
    const mock = makeFetch([jsonResponse(ACCESS_TOKEN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.generateAccessToken({ name: "projects/../secrets" })).rejects.toThrow(
      "Path traversal"
    );
    await expect(client.generateAccessToken({ name: "projects//serviceAccounts/x" })).rejects.toThrow(
      "Empty path segment"
    );
    await expect(client.generateAccessToken({ name: "sa\r\nX-Injected: 1" })).rejects.toThrow("CRLF");
    await expect(client.generateAccessToken({ name: "" })).rejects.toThrow("Missing required path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("percent-encodes reserved characters inside a single segment", async () => {
    const mock = makeFetch([jsonResponse(SIGN_BLOB_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.signBlob({ name: "projects/-/serviceAccounts/a b?c#d" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toContain(encodeURIComponent("a b?c#d"));
    expect(url.search).toBe("");
  });

  test("rejects CRLF sequences in configured headers", async () => {
    const mock = makeFetch([jsonResponse(ACCESS_TOKEN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { Authorization: "Bearer\r\nX: 1" } });

    await expect(client.generateAccessToken({ name: NAME })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("generate_access_token handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(ACCESS_TOKEN_SAMPLE)]);
    const tool = createGenerateAccessTokenTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: NAME, body: { lifetime: "600s" } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.accessToken).toBe("ya29.sample-token");
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").lifetime).toBe("600s");
  });

  test("sign_jwt handler is discoverable and executes", async () => {
    const mock = makeFetch([jsonResponse(SIGN_JWT_SAMPLE)]);
    const tool = createSignJwtTool({ fetch: mock.fetch });
    const found = findTool("sign_jwt");
    expect(found).toBeDefined();
    expect(found?.path).toBe("/v1/{name}:signJwt");

    const result = await tool.handler({ name: NAME, body: { payload: '{"sub":"a"}' } });
    expect(result.signedJwt).toBe("eyJhbGciOiJSUzI1NiJ9.payload.sig");
  });

  test("schemas reject empty names and unknown properties", () => {
    expect(GenerateAccessTokenInput.safeParse({ name: "" }).success).toBe(false);
    expect(GenerateIdTokenInput.safeParse({ name: NAME, unexpected: true }).success).toBe(false);
    expect(SignBlobInput.safeParse({ name: NAME, body: {} }).success).toBe(false);
    expect(SignJwtInput.safeParse({ name: NAME, alt: "xml" }).success).toBe(false);
    expect(SignJwtInput.safeParse({ name: NAME, body: { payload: '{"sub":"a"}' } }).success).toBe(true);
  });

  test("schemas enforce documented constraints", () => {
    const tooLongQuota = GenerateAccessTokenInput.safeParse({ name: NAME, quotaUser: "x".repeat(41) });
    expect(tooLongQuota.success).toBe(false);
    const validQuota = GenerateAccessTokenInput.safeParse({ name: NAME, quotaUser: "x".repeat(40) });
    expect(validQuota.success).toBe(true);
    const badAlt = GenerateAccessTokenInput.safeParse({ name: NAME, alt: "yaml" });
    expect(badAlt.success).toBe(false);
  });
});
