import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NbgAccountInfoClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const accountsPayload = {
  Data: {
    Account: [
      {
        AccountId: "acc-1",
        Currency: "EUR",
        AccountType: "Personal",
        AccountSubType: "CurrentAccount",
      },
    ],
  },
  Links: { Self: "https://apis.nbg.gr/accounts" },
  Meta: { TotalPages: 1 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /account-access-consents",
      "DELETE /account-access-consents/{consentId}",
      "GET /account-access-consents/{consentId}",
      "GET /accounts",
      "GET /accounts/{accountId}",
      "GET /accounts/{accountId}/balances",
      "GET /accounts/{accountId}/beneficiaries",
      "GET /accounts/{accountId}/parties",
      "GET /accounts/{accountId}/party",
      "GET /accounts/{accountId}/scheduled-payments",
      "GET /accounts/{accountId}/standing-orders",
      "GET /accounts/{accountId}/statements",
      "GET /accounts/{accountId}/statements/{statementId}",
      "GET /accounts/{accountId}/statements/{statementId}/file",
      "GET /accounts/{accountId}/statements/{statementId}/transactions",
      "GET /accounts/{accountId}/transactions",
      "GET /party",
      "POST /sandbox",
      "PUT /sandbox",
      "DELETE /sandbox/{sandboxId}",
      "GET /sandbox/{sandboxId}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NbgAccountInfoClient", () => {
  test("getAccounts sends the sandbox-id and bearer headers", async () => {
    const { fetch, calls } = mockFetch(() => json(accountsPayload));
    const client = new NbgAccountInfoClient({
      fetch,
      accessToken: "token-abc",
      sandboxId: "sandbox-1",
      headers: { "x-fapi-interaction-id": "corr-1" },
    });
    const result = await client.getAccounts();
    expect(result.Data.Account?.[0]?.AccountId).toBe("acc-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://apis.nbg.gr/sandbox/uk.openbanking.accountinfo/oauth2/v3.1.5/accounts"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("sandbox-id")).toBe("sandbox-1");
    expect(calls[0]?.headers.get("x-fapi-interaction-id")).toBe("corr-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAccount interpolates the accountId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(accountsPayload));
    const client = createClient({ fetch, sandboxId: "sb" });
    await client.getAccount("acc 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/sandbox/uk.openbanking.accountinfo/oauth2/v3.1.5/accounts/acc%201"
    );
  });

  test("getStatements and getTransactions forward query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Data: {} }));
    const client = new NbgAccountInfoClient({ fetch });
    await client.getStatements("acc-1", { fromStatementDateTime: "2024-01-01T00:00:00Z" });
    await client.getTransactions("acc-1", {
      fromBookingDateTime: "2024-02-01T00:00:00Z",
      toBookingDateTime: "2024-02-28T00:00:00Z",
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      "/sandbox/uk.openbanking.accountinfo/oauth2/v3.1.5/accounts/acc-1/statements"
    );
    expect(first.searchParams.get("fromStatementDateTime")).toBe("2024-01-01T00:00:00Z");
    expect(first.searchParams.has("toStatementDateTime")).toBe(false);
    const second = new URL(calls[1]?.url ?? "");
    expect(second.searchParams.get("toBookingDateTime")).toBe("2024-02-28T00:00:00Z");
  });

  test("createAccountAccessConsent posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json(
        {
          Data: {
            ConsentId: "consent-1",
            CreationDateTime: "2024-01-01T00:00:00Z",
            Status: "AwaitingAuthorisation",
            StatusUpdateDateTime: "2024-01-01T00:00:00Z",
            Permissions: ["ReadAccountsBasic"],
          },
          Risk: {},
        },
        201
      )
    );
    const client = new NbgAccountInfoClient({ fetch });
    const consent = await client.createAccountAccessConsent({
      Data: { Permissions: ["ReadAccountsBasic"] },
      Risk: {},
    });
    expect(consent.Data.ConsentId).toBe("consent-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Data: { Permissions: ["ReadAccountsBasic"] },
      Risk: {},
    });
  });

  test("deleteAccountAccessConsent resolves on 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new NbgAccountInfoClient({ fetch });
    await expect(client.deleteAccountAccessConsent("consent-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain("/account-access-consents/consent-1");
  });

  test("getStatementFile returns the raw PDF bytes", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(new Uint8Array([37, 80, 68, 70]), {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        })
    );
    const client = new NbgAccountInfoClient({ fetch });
    const bytes = await client.getStatementFile("acc-1", "st-1");
    expect(Array.from(bytes)).toEqual([37, 80, 68, 70]);
    expect(calls[0]?.headers.get("Accept")).toBe("application/pdf");
  });

  test("createSandbox and exportSandbox round-trip the sandbox payload", async () => {
    const { fetch, calls } = mockFetch((url, _init, call) =>
      call === 1 && url.pathname.endsWith("/sandbox")
        ? json({ sandboxId: "sb-1", users: [] }, 201)
        : json({ sandboxId: url.pathname.split("/").pop(), users: [] })
    );
    const client = new NbgAccountInfoClient({ fetch });
    const created = await client.createSandbox({ sandboxId: "sb-1" });
    expect(created.sandboxId).toBe("sb-1");
    const exported = await client.exportSandbox("sb-1");
    expect(exported.sandboxId).toBe("sb-1");
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new NbgAccountInfoClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getAccount("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getAccount("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/accounts/{accountId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() =>
      new NbgAccountInfoClient({ baseUrl: "ftp://example.test" }).buildUrl("/accounts")
    ).toThrow("Unsupported protocol");
    const client = new NbgAccountInfoClient({ baseUrl: "https://example.test/api/v3" });
    expect(client.buildUrl("/accounts").toString()).toBe("https://example.test/api/v3/accounts");
  });

  test("retries 429 honouring Retry-After and retries 503 exhaustively", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json({ Data: {} })
    );
    const client = new NbgAccountInfoClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccounts()).resolves.toEqual({ Data: {} });
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const retrying = new NbgAccountInfoClient({
      fetch: failing.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await retrying.getAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const client = new NbgAccountInfoClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.getAccount("acc-1")).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new NbgAccountInfoClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getParty()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and honours the caller abort signal", async () => {
    const injected = new NbgAccountInfoClient({
      fetch: mockFetch(() => json({ Data: {} })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getAccounts()).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const aborting: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NbgAccountInfoClient({ fetch: aborting, maxRetries: 0 });
    await expect(client.getAccounts({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_accounts handler executes the SDK call and serialises the result", async () => {
    const { fetch } = mockFetch(() => json(accountsPayload));
    const tools = createMcpTools(new NbgAccountInfoClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_accounts");
    if (!tool) {
      throw new Error("get_accounts tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(accountsPayload);
  });

  test("get_statement validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new NbgAccountInfoClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_statement", { accountId: "acc-1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const injected = await server.callTool("get_statement", {
      accountId: "../secret",
      statementId: "st-1",
    });
    expect(injected.isError).toBe(true);

    const failure = await server.callTool("get_statement", {
      accountId: "acc-1",
      statementId: "st-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("sandbox tools create and delete through the SDK", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/sandbox") && calls.length === 1
        ? json({ sandboxId: "sb-9", users: [] }, 201)
        : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new NbgAccountInfoClient({ fetch }));
    const created = await server.callTool("create_sandbox", { sandboxId: "sb-9" });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("delete_sandbox", { sandboxId: "sb-9" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("No content");
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const server = createMcpServer(
      new NbgAccountInfoClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-nbg.gr-v3.1.5-openapi");
  });
});
