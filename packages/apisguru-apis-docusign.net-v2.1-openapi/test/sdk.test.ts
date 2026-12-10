import { describe, expect, test } from "bun:test";
import { buildUrl, DocuSignApiError, DocuSignClient, DOCUSIGN_BASE_URL, SDK_ENDPOINTS } from "../src/client";
import { ENDPOINTS } from "../src/endpoints";
import { callMcpTool, MCP_TOOLS, MCP_TOOLS_BY_NAME } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): DocuSignClient {
  return new DocuSignClient({
    baseUrl: DOCUSIGN_BASE_URL,
    accessToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("DocuSignClient transport", () => {
  test("sends a bearer-authenticated request to the templated path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { loginAccounts: [] }));
    const client = makeClient(fetch);
    const payload = await client.request<{ loginAccounts: unknown[] }>("GET", "/oauth/userinfo");
    expect(payload).toEqual({ loginAccounts: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://www.docusign.net/restapi/oauth/userinfo");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("interpolates path parameters and appends query values", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { envelopes: [] }));
    const client = makeClient(fetch);
    await client.request("GET", "/v2.1/accounts/{accountId}/envelopes", {
      pathParams: { accountId: "acct-1" },
      query: { from_date: "2024-01-01", count: 10, status: undefined },
    });
    expect(calls[0]?.url).toBe(
      "https://www.docusign.net/restapi/v2.1/accounts/acct-1/envelopes?from_date=2024-01-01&count=10"
    );
  });

  test("serializes a JSON body and sets the content type", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { envelopeId: "env-1", status: "sent" }));
    const client = makeClient(fetch);
    const result = await client.request<{ envelopeId: string }>("POST", "/v2.1/accounts/{accountId}/envelopes", {
      pathParams: { accountId: "acct-1" },
      body: { emailSubject: "Please sign", status: "sent" },
    });
    expect(result.envelopeId).toBe("env-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ emailSubject: "Please sign", status: "sent" });
  });

  test("tolerates an empty 204 response body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(
      client.request("DELETE", "/v2.1/accounts/{accountId}/envelopes/{envelopeId}/lock", {
        pathParams: { accountId: "acct-1", envelopeId: "env-1" },
      })
    ).resolves.toBeUndefined();
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { errorCode: "SERVICE_UNAVAILABLE" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.request<{ ok: boolean }>("GET", "/v2.1");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.request<{ ok: boolean }>("GET", "/v2.1");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DocuSignApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { errorCode: "ENVELOPE_DOES_NOT_EXIST", message: "The envelope ID is invalid." })
    );
    const client = makeClient(fetch);
    const err = await client
      .request("GET", "/v2.1/accounts/{accountId}/envelopes/{envelopeId}", {
        pathParams: { accountId: "acct-1", envelopeId: "env-1" },
      })
      .catch((caught: unknown) => caught);
    expect(err instanceof DocuSignApiError).toBe(true);
    const apiError = err as DocuSignApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { errorCode: string }).errorCode).toBe("ENVELOPE_DOES_NOT_EXIST");
  });

  test("refreshes the access token through getAccessToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DocuSignClient({
      fetch,
      maxRetries: 0,
      getAccessToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.request("GET", "/v2.1");
    await client.request("GET", "/v2.1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("call dispatches by operationId and rejects unknown ids", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    await client.call("ServiceInformation_GetServiceInformation");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.docusign.net/restapi/service_information");
    await expect(client.call("Not_A_Real_Operation")).rejects.toThrow("Unknown operation");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      DOCUSIGN_BASE_URL,
      "/v2.1/accounts/{accountId}/envelopes",
      { accountId: "acct 1" },
      { count: 5, start_position: undefined }
    );
    expect(url).toBe("https://www.docusign.net/restapi/v2.1/accounts/acct%201/envelopes?count=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(DOCUSIGN_BASE_URL, "/v2.1/accounts/{accountId}", { accountId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v2.1")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl(DOCUSIGN_BASE_URL, "/v2.1/accounts/{accountId}/envelopes")).toThrow(
      "Missing required path parameter: accountId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl(DOCUSIGN_BASE_URL, "/v2.1", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS mirrors the operation table with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINTS.length);
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]).toContain(ep.method);
    }
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = new Set<string>();
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(names.has(tool.name)).toBe(false);
      names.add(tool.name);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("a generated tool handler reaches the SDK client with validated arguments", async () => {
    const tool = MCP_TOOLS_BY_NAME.get("service_information_get_service_information");
    expect(tool).toBeDefined();
    if (!tool) return;
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { serviceVersions: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(tool.name, { pathParams: {}, query: { foo: "bar" } }, client);
    expect(result).toEqual({ serviceVersions: [] });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://www.docusign.net/restapi/service_information?foo=bar");
  });

  test("a tool with path parameters forwards the body", async () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.method === "POST" && candidate.path.includes("{accountId}"));
    expect(tool).toBeDefined();
    if (!tool) return;
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { ok: true }));
    const client = makeClient(fetch);
    await callMcpTool(tool.name, { pathParams: { accountId: "acct-1" }, body: { a: 1 } }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.startsWith("https://www.docusign.net/restapi/")).toBe(true);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ a: 1 });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("service_information_get_service_information");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ pathParams: {} }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pathParams: {}, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pathParams: {}, query: { q: { nested: true } } }).success).toBe(false);
    const withPath = MCP_TOOLS.find((candidate) => /\{accountId\}/.test(candidate.path));
    expect(withPath).toBeDefined();
    expect(withPath?.inputSchema.safeParse({ pathParams: {} }).success).toBe(false);
    expect(withPath?.inputSchema.safeParse({ pathParams: { accountId: "acct-1" } }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
