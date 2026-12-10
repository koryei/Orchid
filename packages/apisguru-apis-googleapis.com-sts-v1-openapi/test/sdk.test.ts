import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  StsClient,
  callTool,
  createClient,
  createMcpServer,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const baseUrl = "https://sts.example.test";

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(["POST /v1/introspect", "POST /v1/oauthtoken", "POST /v1/token"]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("StsClient", () => {
  it("posts an introspection request with a JSON body", async () => {
    const payload = { active: true, iss: "https://accounts.google.com", sub: "123" };
    const { fetch, calls } = mockFetch(() => jsonResponse(payload));
    const client = createClient({ baseUrl, fetch });

    const result = await client.introspectToken({ token: "ya29.abc", tokenTypeHint: "access_token" });

    expect(result.active).toBe(true);
    expect(result.sub).toBe("123");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${baseUrl}/v1/introspect`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      token: "ya29.abc",
      tokenTypeHint: "access_token",
    });
  });

  it("exchanges an oauth authorization code and forwards global query params", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ access_token: "ya29.new", expires_in: 3600 }));
    const client = createClient({ baseUrl, fetch });

    const result = await client.exchangeOauthToken(
      { grantType: "authorization_code", code: "code-1", codeVerifier: "verifier", redirectUri: "http://localhost" },
      { global: { prettyPrint: true, alt: "json", xgafv: "2", quotaUser: "u1" } },
    );

    expect(result.access_token).toBe("ya29.new");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/oauthtoken");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("quotaUser")).toBe("u1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      grantType: "authorization_code",
      code: "code-1",
      codeVerifier: "verifier",
      redirectUri: "http://localhost",
    });
  });

  it("sends the bearer token when one is configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch, token: () => "ya29.bearer" });

    await client.exchangeToken({
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
      audience: "//iam.googleapis.com/projects/1/locations/global/workloadIdentityPools/p/providers/x",
      requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      subjectToken: "jwt",
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
    });

    expect(calls[0]?.url).toBe(`${baseUrl}/v1/token`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer ya29.bearer");
  });

  it("retries a 503 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 503 }) : jsonResponse({ token_type: "Bearer" }),
    );
    const client = createClient({ baseUrl, fetch, baseDelayMs: 1 });

    const result = await client.exchangeToken({ grantType: "x" });

    expect(result.token_type).toBe("Bearer");
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ active: false }),
    );
    const client = createClient({ baseUrl, fetch, baseDelayMs: 1 });

    const result = await client.introspectToken({ token: "t" });

    expect(result.active).toBe(false);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the Google API error message for non-retryable failures", async () => {
    const errorBody = {
      error: { code: 401, message: "Request had invalid authentication credentials.", status: "UNAUTHENTICATED" },
    };
    const { fetch, calls } = mockFetch(() => jsonResponse(errorBody, { status: 401 }));
    const client = createClient({ baseUrl, fetch, baseDelayMs: 1 });

    const error = await client.exchangeToken({ grantType: "x" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("Request had invalid authentication credentials.");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new StsClient({ baseUrl, fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    const error = await client.introspectToken({ token: "t" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs and CRLF header injection", async () => {
    const ssrf = createClient({ baseUrl: "ftp://sts.example.test" });
    const ssrfError = await ssrf.introspectToken({}).catch((err: unknown) => err);
    expect((ssrfError as Error).message).toContain("Unsupported protocol");

    const injected = createClient({ baseUrl, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    const injectionError = await injected.introspectToken({}).catch((err: unknown) => err);
    expect((injectionError as Error).message).toContain("CRLF");
  });

  it("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not json", { status: 200 }));
    const client = createClient({ baseUrl, fetch });

    const error = await client.exchangeOauthToken({}).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain("Malformed JSON");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and an executable handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through the introspect tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ active: true, scope: "openid" }));
    const client = createClient({ baseUrl, fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("sts_introspect", { body: { token: "ya29.abc" } });

    expect(result).toEqual({ active: true, scope: "openid" });
    expect(calls[0]?.url).toBe(`${baseUrl}/v1/introspect`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ token: "ya29.abc" });
  });

  it("serializes structured access boundary options for the token tool", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ access_token: "ya29.bound" }));
    const client = createClient({ baseUrl, fetch });

    const result = await callTool(client, "sts_token", {
      body: {
        grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
        options: {
          accessBoundary: {
            accessBoundaryRules: [{ availableResource: "//storage.googleapis.com/projects/_/buckets/b" }],
          },
          userProject: "my-project",
        },
      },
    });

    expect(result).toEqual({ access_token: "ya29.bound" });
    const sent = JSON.parse(calls[0]?.body ?? "{}") as { options: string };
    expect(JSON.parse(sent.options)).toEqual({
      accessBoundary: { accessBoundaryRules: [{ availableResource: "//storage.googleapis.com/projects/_/buckets/b" }] },
      userProject: "my-project",
    });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch });

    const error = await callTool(client, "sts_oauthtoken", { global: { alt: "xml" } }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
