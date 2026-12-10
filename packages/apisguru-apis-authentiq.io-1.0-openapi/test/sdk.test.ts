import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Client,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : "",
    });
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

const sampleClient: Client = {
  client_name: "Example",
  client_uri: "https://example.test",
  redirect_uris: ["https://example.test/cb"],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /authorize",
      "GET /client",
      "POST /client",
      "DELETE /client/{client_id}",
      "GET /client/{client_id}",
      "PUT /client/{client_id}",
      "POST /token",
      "GET /userinfo",
      "GET /{client_id}/iframe",
    ]);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("authorize forwards every OIDC query parameter to /authorize", async () => {
    const { fetch, calls } = mockFetch(() => json({ redirect: "https://example.test/cb?code=1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.authorize({
      client_id: "cid",
      response_type: "code id_token",
      scope: "openid email",
      redirect_uri: "https://example.test/cb",
      state: "0123456789",
      response_mode: "query",
      nonce: "n-1",
      display: "popup",
      prompt: "consent",
      max_age: 60,
      ui_locales: "en nl",
    });
    expect(result).toEqual({ redirect: "https://example.test/cb?code=1" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://connect.authentiq.io");
    expect(url.pathname).toBe("/authorize");
    expect(url.searchParams.get("client_id")).toBe("cid");
    expect(url.searchParams.get("response_type")).toBe("code id_token");
    expect(url.searchParams.get("scope")).toBe("openid email");
    expect(url.searchParams.get("state")).toBe("0123456789");
    expect(url.searchParams.get("max_age")).toBe("60");
    expect(url.searchParams.get("ui_locales")).toBe("en nl");
  });

  test("client lists clients and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleClient]));
    const client = createClient({ fetch, accessToken: "tok-123" });
    const result = await client.client();
    expect(result).toEqual([sampleClient]);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/client");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createClient posts the JSON client object", async () => {
    const { fetch, calls } = mockFetch(() => json({ client_id: "new-id" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createClient(sampleClient);
    expect(result).toEqual({ client_id: "new-id" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleClient);
  });

  test("getClient, updateClient and clientClient_id hit the templated path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json({ ...sampleClient, client_id: url.pathname.split("/").pop() });
      }
      return json({ ...sampleClient, client_id: url.pathname.split("/").pop() });
    });
    const client = new OrchidClient({ fetch });
    expect((await client.getClient("abc")).client_id).toBe("abc");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/client/abc");

    expect((await client.updateClient("abc", sampleClient)).client_id).toBe("abc");
    expect(calls[1]?.method).toBe("PUT");

    expect(await client.clientClient_id("abc")).toBeUndefined();
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/client/abc");
  });

  test("token posts a form-encoded body and an optional Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ token_type: "Bearer", access_token: "at" }));
    const client = new OrchidClient({ fetch });
    const result = await client.token(
      {
        client_id: "cid",
        client_secret: "secret",
        grant_type: "authorization_code",
        code: "code-1",
        redirect_uri: "https://example.test/cb",
      },
      "Basic Y2lkOnNlY3JldA=="
    );
    expect(result.token_type).toBe("Bearer");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic Y2lkOnNlY3JldA==");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("grant_type")).toBe("authorization_code");
    expect(form.get("code")).toBe("code-1");
    expect(form.get("client_id")).toBe("cid");
  });

  test("userInfo decodes the OIDC profile", async () => {
    const profile = { sub: "sub-1", email: "a@b.co", email_verified: true };
    const { fetch } = mockFetch(() => json(profile));
    const client = new OrchidClient({ fetch });
    expect(await client.userInfo()).toEqual(profile);
  });

  test("authorizeIframe uses the client_id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.authorizeIframe("cid-9");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/cid-9/iframe");
  });

  test("surfaces ApiError with the parsed OAuth2 error body", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid_client" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.client().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ error: "invalid_client" });
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "too_many_requests" }, 429, { "Retry-After": "0" }) : json([sampleClient])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.client()).toEqual([sampleClient]);
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid_request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.userInfo()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.userInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/client")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/client/{client_id}", { client_id: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl("/client/{client_id}")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.userInfo()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("client tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([sampleClient]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "client");
    if (!tool) {
      throw new Error("client tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual([sampleClient]);
  });

  test("token tool validates input and forwards the form request", async () => {
    const { fetch, calls } = mockFetch(() => json({ token_type: "Bearer" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("token", { client_id: "cid" });
    expect(invalid.isError).toBe(true);

    const ok = await server.callTool("token", {
      client_id: "cid",
      client_secret: "secret",
      grant_type: "authorization_code",
      code: "code-1",
      redirect_uri: "https://example.test/cb",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URLSearchParams(calls[0]?.body ?? "").get("client_secret")).toBe("secret");
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("userInfo", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain("HTTP 401");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
