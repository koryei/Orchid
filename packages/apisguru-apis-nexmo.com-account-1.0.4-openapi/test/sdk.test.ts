import { describe, expect, it } from "bun:test";
import {
  AccountClient,
  ApiError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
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

const apiKey = "abcd1234";
const apiSecret = "ABCDEFGH01234abc";
const secretIdValue = "01234567-aaaa-bbbb-cccc-defdefdefdef";
const secretInfo = {
  id: secretIdValue,
  created_at: "2018-12-03T10:07:23Z",
  _links: { self: { href: `/accounts/${apiKey}/secrets/${secretIdValue}` } },
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /account/get-balance",
      "POST /account/register-sender",
      "POST /account/settings",
      "POST /account/top-up",
      "GET /accounts/{api_key}/secrets",
      "POST /accounts/{api_key}/secrets",
      "DELETE /accounts/{api_key}/secrets/{secret_id}",
      "GET /accounts/{api_key}/secrets/{secret_id}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("AccountClient", () => {
  it("gets the account balance with query credentials on the REST origin", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: 10.171275, autoReload: false }));
    const client = createClient({ apiKey, apiSecret, fetch });

    const balance = await client.getAccountBalance();

    expect(balance.value).toBeCloseTo(10.171275);
    expect(balance.autoReload).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(`${url.origin}${url.pathname}`).toBe("https://rest.nexmo.com/account/get-balance");
    expect(url.searchParams.get("api_key")).toBe(apiKey);
    expect(url.searchParams.get("api_secret")).toBe(apiSecret);
  });

  it("registers an email sender with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ provider: "email", value: "bob@company.com", name: "my-email-link", application_ids: ["a1"] }),
    );
    const client = createClient({ apiKey, apiSecret, fetch });

    const result = await client.registerSender({ provider: "email", value: "bob@company.com", name: "my-email-link" });

    expect(result.provider).toBe("email");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      provider: "email",
      value: "bob@company.com",
      name: "my-email-link",
    });
  });

  it("changes account settings with a form-encoded body", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ "mo-callback-url": "https://example.com/webhooks/inbound-sms", "max-calls-per-second": 30 }),
    );
    const client = createClient({ apiKey, apiSecret, fetch });

    const settings = await client.changeAccountSettings({
      moCallBackUrl: "https://example.com/webhooks/inbound-sms",
    });

    expect(settings["max-calls-per-second"]).toBe(30);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("moCallBackUrl")).toBe("https://example.com/webhooks/inbound-sms");
    expect(form.has("drCallBackUrl")).toBe(false);
  });

  it("tops up the balance with the transaction reference", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ "error-code": "200", "error-code-label": "success" }));
    const client = createClient({ apiKey, apiSecret, fetch });

    const result = await client.topUpAccountBalance({ trx: "8ef2447e69604f642ae59363aa5f781b" });

    expect(result["error-code"]).toBe("200");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("trx")).toBe("8ef2447e69604f642ae59363aa5f781b");
  });

  it("lists API secrets with HTTP basic auth and an encoded path parameter", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ _embedded: { secrets: [secretInfo] } }));
    const client = createClient({ fetch, apiKey, apiSecret });

    const list = await client.retrieveAPISecrets(apiKey);

    expect(list._embedded?.secrets).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://api.nexmo.com/accounts/${apiKey}/secrets`);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa(`${apiKey}:${apiSecret}`)}`);
  });

  it("creates an API secret and returns the created metadata", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(secretInfo, { status: 201 }));
    const client = createClient({ fetch, apiKey, apiSecret });

    const created = await client.createAPISecret(apiKey, { secret: "example-4PI-secret" });

    expect(created.id).toBe(secretIdValue);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ secret: "example-4PI-secret" });
  });

  it("retrieves a single API secret", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(secretInfo));
    const client = createClient({ fetch, apiKey, apiSecret });

    const secret = await client.retrieveAPISecret(apiKey, secretIdValue);

    expect(secret.id).toBe(secretIdValue);
    expect(calls[0]?.url).toBe(`https://api.nexmo.com/accounts/${apiKey}/secrets/${secretIdValue}`);
  });

  it("revokes an API secret and resolves on the 204 empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch, apiKey, apiSecret });

    const result = await client.revokeAPISecret(apiKey, secretIdValue);

    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://api.nexmo.com/accounts/${apiKey}/secrets/${secretIdValue}`);
  });

  it("retries a 503 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ detail: "unavailable" }), { status: 503 })
        : jsonResponse({ value: 1, autoReload: true }),
    );
    const client = createClient({ fetch, baseDelayMs: 1 });

    const balance = await client.getAccountBalance();

    expect(balance.autoReload).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } }) : jsonResponse(secretInfo),
    );
    const client = createClient({ fetch, baseDelayMs: 1 });

    const secret = await client.retrieveAPISecret(apiKey, secretIdValue);

    expect(secret.id).toBe(secretIdValue);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error detail for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ title: "Invalid API Key", detail: "API key 'abc123' not found" }), {
        status: 401,
      }),
    );
    const client = createClient({ fetch, baseDelayMs: 1 });

    const error = await client.retrieveAPISecrets(apiKey).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("API key 'abc123' not found");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new AccountClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    const error = await client.getAccountBalance().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs and path parameters", async () => {
    const ssrf = createClient({ baseUrl: "ftp://api.nexmo.com" });
    const ssrfError = await ssrf.getAccountBalance().catch((err: unknown) => err);
    expect((ssrfError as Error).message).toContain("Unsupported protocol");

    const { fetch } = mockFetch(() => jsonResponse({}));
    const traversal = createClient({ fetch });
    const traversalError = await traversal.retrieveAPISecrets("../secrets").catch((err: unknown) => err);
    expect((traversalError as Error).message).toContain("Unsafe path parameter");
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

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: 5.5, autoReload: true }));
    const client = createClient({ fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("get_account_balance", {});

    expect(result).toEqual({ value: 5.5, autoReload: true });
    expect(calls).toHaveLength(1);
  });

  it("revokes a secret through the MCP tool", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });

    const result = await callTool(client, "revoke_api_secret", { api_key: apiKey, secret_id: secretIdValue });

    expect(result).toEqual({ revoked: true });
    expect(calls[0]?.method).toBe("DELETE");
  });

  it("creates a secret through the MCP tool after validating the payload", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(secretInfo, { status: 201 }));
    const client = createClient({ fetch });

    const result = await callTool(client, "create_api_secret", { api_key: apiKey, secret: "example-4PI-secret" });

    expect(result).toEqual(secretInfo);
    expect(calls[0]?.url).toBe(`https://api.nexmo.com/accounts/${apiKey}/secrets`);
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ fetch });

    const error = await callTool(client, "create_api_secret", { api_key: apiKey, secret: "weak" }).catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({});
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
