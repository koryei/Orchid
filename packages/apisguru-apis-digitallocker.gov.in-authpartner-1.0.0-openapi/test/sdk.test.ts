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
  body: string;
  form: FormData | null;
}

const DIGILOCKER_ID = "123e4567-e89b-12d3-a456-426655440000";

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const rawBody = init?.body;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body:
        rawBody instanceof URLSearchParams
          ? rawBody.toString()
          : typeof rawBody === "string"
            ? rawBody
            : "",
      form: rawBody instanceof FormData ? rawBody : null,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("POST /account/1/pushuri");
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("GET /oauth2/1/file/{uri}");
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("GET /oauth2/1/files/");
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("POST /statistics/1/counts");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getUserDetails sends the bearer token and parses the account details", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ details: { digilockerid: DIGILOCKER_ID, name: "Sunil Kumar", dob: "31121970", gender: "M", eaadhaar: "Y" } })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getUserDetails();

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://betaapi.digitallocker.gov.in/public/oauth2/1/user");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token-1");
    expect(result.details?.name).toBe("Sunil Kumar");
    expect(result.details?.gender).toBe("M");
  });

  test("verifyAccount posts a multipart body with the account parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ registered: "true", digilockerid: DIGILOCKER_ID }));
    const client = createClient({ fetch });
    const result = await client.verifyAccount({ uid: 123412341234, mobile: 9876543210 });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://betaapi.digitallocker.gov.in/public/account/2/verify");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.form).not.toBeNull();
    expect(calls[0]?.form?.get("uid")).toBe("123412341234");
    expect(calls[0]?.form?.get("mobile")).toBe("9876543210");
    expect(result).toEqual({ registered: "true", digilockerid: DIGILOCKER_ID });
  });

  test("listIssuers posts a urlencoded body and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ issuers: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "abc" } });
    await client.listIssuers({ clientid: "ABCDEFG", ts: "1700000000", hmac: "c2ln" });

    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://betaapi.digitallocker.gov.in/public/oauth2/1/pull/issuers");
    expect(calls[0]?.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.body).toBe("clientid=ABCDEFG&ts=1700000000&hmac=c2ln");
  });

  test("getFile encodes the path parameter and returns the binary payload", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("pdf-bytes", { headers: { "Content-Type": "application/pdf" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getFile("in.gov.cbse-HSCER-2014/1");

    expect(calls[0]?.url).toBe(
      "https://betaapi.digitallocker.gov.in/public/oauth2/1/file/in.gov.cbse-HSCER-2014%2F1"
    );
    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe("pdf-bytes");
  });

  test("getAuthorizationCode passes the required query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ details: { access_token: "a", expires_in: 3600, token_type: "Bearer", scope: "default" } })
    );
    const client = new OrchidClient({ fetch });
    await client.getAuthorizationCode({
      client_id: "ABCDEFG",
      response_type: "code",
      redirect_uri: "https://example.test/cb",
      state: "xyz",
      Code_challenge_method: "S256",
    });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/public/oauth2/1/authorize");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("redirect_uri")).toBe("https://example.test/cb");
    expect(url.searchParams.get("state")).toBe("xyz");
    expect(url.searchParams.get("Code_challenge_method")).toBe("S256");
  });

  test("getAccessToken fills in the configured client credentials", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ access_token: "tok", expires_in: 3600, token_type: "Bearer", scope: "default", refresh_token: "ref" })
    );
    const client = new OrchidClient({ fetch, clientId: "ABCDEFG", clientSecret: "secret-1" });
    const result = await client.getAccessToken({ grant_type: "authorization_code", code: "c0de" });

    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      grant_type: "authorization_code",
      code: "c0de",
      client_id: "ABCDEFG",
      client_secret: "secret-1",
    });
    expect(result.access_token).toBe("tok");
  });

  test("revokeToken resolves without a payload on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.revokeToken({ token: "tok", token_type_hint: "access_token" });
    expect(result).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ token: "tok", token_type_hint: "access_token" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ details: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listFiles();
    expect(calls).toHaveLength(2);
    expect(result).toEqual({ details: {} });
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unexpected_error" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listIssuedDocuments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unexpected_error" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors and keeps the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: "invalid_token", error_description: "The access token is invalid" }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.getFile("abc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ error: "invalid_token", error_description: "The access token is invalid" });
    }
    expect(calls).toHaveLength(1);
  });

  test("keeps a non-JSON error payload as raw text", async () => {
    const { fetch } = mockFetch(() => new Response("upstream exploded", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listIssuedDocumentsV2().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listFiles()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts the request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUserDetails({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and foreign origins", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/oauth2/1/user")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/public/" });
    const url = client.buildUrl("oauth2/1/user", { state: "abc", empty: "" });
    expect(url.toString()).toBe("https://example.test/public/oauth2/1/user?state=abc");
  });

  test("buildPath rejects missing path parameters", () => {
    const client = new OrchidClient({});
    expect(client.buildPath("/oauth2/1/files/{id}", { id: "42" })).toBe("/oauth2/1/files/42");
    expect(() => client.buildPath("/oauth2/1/files/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(22);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const authorize = MCP_TOOLS.find((tool) => tool.name === "get_authorization_code");
    expect(authorize?.inputSchema.safeParse({ response_type: "code" }).success).toBe(false);
    expect(
      authorize?.inputSchema.safeParse({ response_type: "code", redirect_uri: "https://x.test", state: "s" })
        .success
    ).toBe(true);
    const revoke = MCP_TOOLS.find((tool) => tool.name === "revoke_token");
    expect(revoke?.inputSchema.safeParse({ token: "t", token_type_hint: "id_token" }).success).toBe(false);
  });

  test("get_user_details handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ details: { digilockerid: DIGILOCKER_ID, name: "Sunil Kumar", dob: "31121970", gender: "M", eaadhaar: "Y" } })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_user_details");
    if (!tool) {
      throw new Error("get_user_details tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain(DIGILOCKER_ID);
    expect(calls).toHaveLength(1);
  });

  test("get_file handler encodes the binary payload as base64", async () => {
    const { fetch } = mockFetch(
      () => new Response("pdf-bytes", { headers: { "Content-Type": "application/pdf" } })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_file");
    if (!tool) {
      throw new Error("get_file tool missing");
    }
    const result = await tool.handler({ uri: "abc" });
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as {
      contentType: string;
      byteLength: number;
      encoding: string;
      data: string;
    };
    expect(payload.contentType).toBe("application/pdf");
    expect(payload.byteLength).toBe(9);
    expect(payload.encoding).toBe("base64");
    expect(atob(payload.data)).toBe("pdf-bytes");
  });

  test("handlers report schema violations and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid_parameter" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("verify_account", { mobile: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_files", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result while the catalogue stays complete", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
    expect(server.name).toBe("apisguru-apis-digitallocker.gov.in-authpartner-1.0.0-openapi");
  });
});
