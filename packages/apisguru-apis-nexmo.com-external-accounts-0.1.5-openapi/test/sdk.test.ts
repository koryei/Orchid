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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const BASE = "https://api.nexmo.com/beta/chatapp-accounts";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /",
      "POST /messenger",
      "DELETE /messenger/{external_id}",
      "GET /messenger/{external_id}",
      "PATCH /messenger/{external_id}",
      "GET /viber_service_msg/{external_id}",
      "GET /whatsapp/{external_id}",
      "POST /{provider}/{external_id}/applications",
      "DELETE /{provider}/{external_id}/applications/{application_id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAccounts forwards provider and pagination query params", async () => {
    const payload = { _embedded: [{ external_id: "1", api_key: "k", provider: "whatsapp" }], page_number: 2, page_size: 5 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAccounts({ provider: "whatsapp", pageNumber: 2, pageSize: 5 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/beta/chatapp-accounts/");
    expect(url.searchParams.get("provider")).toBe("whatsapp");
    expect(url.searchParams.get("page_number")).toBe("2");
    expect(url.searchParams.get("page_size")).toBe("5");
  });

  test("sends bearer authorization and JSON content type on create", async () => {
    const account = { external_id: "123", api_key: "k", provider: "messenger", access_token: "t" };
    const { fetch, calls } = mockFetch(() => json(account, 201));
    const client = createClient({ fetch, token: "secret-token" });
    const created = await client.createMessengerAccount({
      external_id: "123",
      access_token: "page-token",
      name: "My Page",
    });
    expect(created).toEqual(account);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      external_id: "123",
      access_token: "page-token",
      name: "My Page",
    });
  });

  test("supports basic auth when apiKey and apiSecret are given", async () => {
    const { fetch, calls } = mockFetch(() => json({ external_id: "1", api_key: "k", provider: "viber_service_msg" }));
    const client = new OrchidClient({ fetch, apiKey: "user", apiSecret: "pass" });
    await client.getViberServiceMsgAccount("1");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/beta/chatapp-accounts/viber_service_msg/1");
  });

  test("patch and delete use the right methods and handle 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ external_id: "9", api_key: "k", provider: "messenger", name: "new" })
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateMessengerAccount("9", { name: "new" });
    expect(updated.name).toBe("new");
    await expect(client.deleteMessengerAccount("9")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("links and unlinks applications on provider-scoped paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ external_id: "77", api_key: "k", provider: "whatsapp", applications: ["app-1"] })
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.linkApplication("whatsapp", "77", "app-1");
    await client.unlinkApplication("whatsapp", "77", "app-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/beta/chatapp-accounts/whatsapp/77/applications"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ application: "app-1" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/beta/chatapp-accounts/whatsapp/77/applications/app-1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json({ external_id: "1", api_key: "k", provider: "messenger" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const account = await client.getMessengerAccount("1");
    expect(account.external_id).toBe("1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWhatsappAccount("1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Unauthorised" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAccounts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMessengerAccount("1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.getMessengerAccount("../admin")).toThrow("Invalid path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAccounts({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_accounts handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ _embedded: [], page_number: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_accounts");
    if (!tool) {
      throw new Error("list_accounts tool missing");
    }
    const result = await tool.handler({ provider: "viber_service_msg", page_size: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"_embedded":[],"page_number":1}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("provider")).toBe("viber_service_msg");
    expect(url.searchParams.get("page_size")).toBe("10");
  });

  test("link_application validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "Forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("link_application", {
      provider: "unknown",
      external_id: "1",
      application: "app",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("link_application", {
      provider: "messenger",
      external_id: "1",
      application: "app",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("delete_messenger_account returns the deleted id", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_messenger_account", { external_id: "42" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"deleted":"42"}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
