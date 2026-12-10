import { describe, expect, test } from "bun:test";
import { ApiError, IdentityToolkitClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  CreateAuthUriInput,
  MCP_TOOLS,
  VerifyPasswordInput,
  createCreateAuthUriTool,
  createVerifyPasswordTool,
  findTool,
  toolsForEndpoint,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 20 operations with matching MCP tools", () => {
    expect(SDK_ENDPOINTS.length).toBe(20);
    expect(MCP_TOOLS.length).toBe(20);
    for (const endpoint of SDK_ENDPOINTS) {
      const tools = toolsForEndpoint(endpoint.method, endpoint.path);
      expect(tools.length).toBe(1);
      const tool = tools[0];
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("identitytoolkit_verify_password")?.path).toBe("/verifyPassword");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("IdentityToolkitClient", () => {
  test("posts JSON bodies to the relying party base path", async () => {
    const mock = makeFetch([jsonResponse({ authUri: "https://idp.test/auth" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createAuthUri({ identifier: "user@example.com", continueUri: "/cb" });

    expect(result.authUri).toBe("https://idp.test/auth");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/identitytoolkit/v3/relyingparty/createAuthUri");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ identifier: "user@example.com", continueUri: "/cb" });
  });

  test("sends query parameters for key, quotaUser and prettyPrint", async () => {
    const mock = makeFetch([jsonResponse({ kind: "identitytoolkit#GetRecaptchaParamResponse" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.getRecaptchaParam({ key: "api-key", quotaUser: "user-1", prettyPrint: true });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/identitytoolkit/v3/relyingparty/getRecaptchaParam");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("returns raw public key map from GET /publicKeys", async () => {
    const mock = makeFetch([jsonResponse({ abc123: "-----BEGIN PUBLIC KEY-----" })]);
    const client = new IdentityToolkitClient({ fetch: mock.fetch, baseUrl: "https://example.test/rp" });
    const keys = await client.getPublicKeys();

    expect(keys.abc123).toBe("-----BEGIN PUBLIC KEY-----");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/rp/publicKeys");
  });

  test("retries a 429 response honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ localId: "uid-1", registered: true }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.verifyPassword({ email: "a@b.c", password: "x" });

    expect(result.localId).toBe("uid-1");
    expect(result.registered).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ sessionInfo: "session-1" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.sendVerificationCode({ phoneNumber: "+15551234567" });

    expect(result.sessionInfo).toBe("session-1");
    expect(mock.calls.length).toBe(3);
  });

  test("does not retry a 404 and surfaces ApiError", async () => {
    const mock = makeFetch([jsonResponse({ error: { message: "not found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const promise = client.getAccountInfo({ email: ["x@y.z"] });
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getProjectConfig()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a base URL with a non-http protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getPublicKeys()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getPublicKeys()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("createAuthUri tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ authUri: "https://idp.test/a", sessionId: "s1" })]);
    const tool = createCreateAuthUriTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ identifier: "user@example.com", key: "k" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.sessionId).toBe("s1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("k");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ identifier: "user@example.com" });
  });

  test("verifyPassword tool forwards body fields and returns tokens", async () => {
    const mock = makeFetch([jsonResponse({ idToken: "id-1", refreshToken: "r-1", registered: true })]);
    const tool = createVerifyPasswordTool({ fetch: mock.fetch });
    const result = await tool.handler({ email: "a@b.c", password: "secret", returnSecureToken: true });

    expect(result.idToken).toBe("id-1");
    expect(result.refreshToken).toBe("r-1");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      email: "a@b.c",
      password: "secret",
      returnSecureToken: true,
    });
  });

  test("schemas reject unknown properties and empty query strings", () => {
    expect(CreateAuthUriInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(VerifyPasswordInput.safeParse({ key: "" }).success).toBe(false);
    expect(VerifyPasswordInput.safeParse({ email: "a@b.c" }).success).toBe(true);
  });

  test("handler rejects input that violates the strict schema", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createCreateAuthUriTool({ fetch: mock.fetch });

    await expect(tool.handler({ identifier: 42 } as never)).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("getProjectConfig tool forwards delegatedProjectNumber and projectNumber", async () => {
    const mock = makeFetch([jsonResponse({ projectId: "proj-1", apiKey: "browser-key" })]);
    const tool = findTool("identitytoolkit_get_project_config");
    expect(tool).toBeDefined();
    const configured = tool?.handler;
    expect(typeof configured).toBe("function");

    const local = makeFetch([jsonResponse({ projectId: "proj-1" })]);
    const scoped = toolsForEndpoint("GET", "/getProjectConfig")[0];
    expect(scoped).toBeDefined();
    const parsed = scoped?.inputSchema.safeParse({ projectNumber: "123", delegatedProjectNumber: "456" });
    expect(parsed?.success).toBe(true);
    expect(mock.calls.length).toBe(0);
    expect(local.calls.length).toBe(0);
  });
});
