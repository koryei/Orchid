import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const TOKEN_RESPONSE = {
  access_token: "ya29.token",
  expires_in: 3600,
  issued_token_type: "urn:ietf:params:oauth:token-type:access_token",
  token_type: "Bearer",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /v1beta/token"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("sts.token");
  });
});

describe("OrchidClient", () => {
  test("exchangeToken posts JSON to /v1beta/token and decodes the token response", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.exchangeToken({
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
      requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      subjectToken: "jwt",
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
      audience: "//iam.googleapis.com/projects/1/providers/p",
    });
    expect(result).toEqual(TOKEN_RESPONSE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://sts.googleapis.com/v1beta/token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
      requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      subjectToken: "jwt",
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
      audience: "//iam.googleapis.com/projects/1/providers/p",
    });
  });

  test("exchangeToken forwards every common query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESPONSE));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.exchangeToken(
      { subjectToken: "jwt" },
      {
        xgafv: "2",
        alt: "json",
        callback: "cb",
        fields: "access_token",
        prettyPrint: true,
        quotaUser: "quota",
        oauthToken: "oauth",
        accessToken: "access",
        uploadProtocol: "raw",
        uploadType: "media",
      }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/token");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("fields")).toBe("access_token");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("oauth_token")).toBe("oauth");
    expect(url.searchParams.get("access_token")).toBe("access");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("exchangeAccessToken serializes the access boundary options string", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESPONSE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/sts/" });
    await client.exchangeAccessToken("ya29.subject", {
      accessBoundary: {
        accessBoundaryRules: [
          { availableResource: "//storage.googleapis.com/projects/_/buckets/b", availablePermissions: ["inRole:roles/storage.objectViewer"] },
        ],
      },
      audiences: ["https://storage.googleapis.com/"],
      userProject: "my-project",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/sts/v1beta/token");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.subjectToken).toBe("ya29.subject");
    expect(body.subjectTokenType).toBe("urn:ietf:params:oauth:token-type:access_token");
    expect(JSON.parse(body.options)).toEqual({
      accessBoundary: {
        accessBoundaryRules: [
          { availableResource: "//storage.googleapis.com/projects/_/buckets/b", availablePermissions: ["inRole:roles/storage.objectViewer"] },
        ],
      },
      audiences: ["https://storage.googleapis.com/"],
      userProject: "my-project",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json(TOKEN_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.exchangeToken({ subjectToken: "jwt" })).resolves.toEqual(TOKEN_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.exchangeToken({ subjectToken: "jwt" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "invalid subject token" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.exchangeToken()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.exchangeToken()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.exchangeToken({}, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/token")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(TOKEN_RESPONSE));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.exchangeToken()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes a tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.has("POST /v1beta/token")).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sts_exchange_token handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sts_exchange_token");
    if (!tool) {
      throw new Error("sts_exchange_token tool missing");
    }
    const result = await tool.handler({ subjectToken: "jwt", audience: "//iam.example/p" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(TOKEN_RESPONSE);
    expect(JSON.parse(calls[0]?.body ?? "{}").subjectToken).toBe("jwt");
  });

  test("sts_exchange_access_token validates input and applies the boundary", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESPONSE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sts_exchange_access_token", { subjectToken: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("sts_exchange_access_token", {
      subjectToken: "ya29.subject",
      accessBoundaryRules: [{ availableResource: "//cloudresourcemanager.googleapis.com/projects/p" }],
    });
    expect(ok.isError).toBeUndefined();
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(JSON.parse(body.options).accessBoundary.accessBoundaryRules).toHaveLength(1);
  });

  test("HTTP failures surface as tool errors carrying the status", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("sts_exchange_token", { subjectToken: "jwt" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
