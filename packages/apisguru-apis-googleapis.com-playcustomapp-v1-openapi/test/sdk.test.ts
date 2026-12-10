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
  body: string | null;
  signal: AbortSignal | null;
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
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal ?? null,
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

const CUSTOM_APPS_PATH = "/playcustomapp/v1/accounts/{account}/customApps";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`POST ${CUSTOM_APPS_PATH}`]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("playcustomapp.accounts.customApps.create");
  });
});

describe("OrchidClient", () => {
  test("createCustomApp posts the body and decodes the created app", async () => {
    const created = { packageName: "com.example.app", title: "My App", languageCode: "en-US" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = new OrchidClient({ fetch });
    const result = await client.createCustomApp({
      account: "acct-42",
      body: { title: "My App", languageCode: "en-US" },
    });
    expect(result).toEqual(created);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://playcustomapp.googleapis.com/playcustomapp/v1/accounts/acct-42/customApps"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "My App", languageCode: "en-US" });
  });

  test("encodes path parameters and forwards Google system query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "x" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.createCustomApp({
      account: "a/b c",
      body: { title: "x" },
      alt: "json",
      prettyPrint: true,
      quotaUser: "quota-1",
      dollarXgafv: "2",
      uploadProtocol: "raw",
      uploadType: "media",
      fields: "title",
      callback: "cb",
      oauthToken: "oauth",
      accessToken: "at",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/playcustomapp/v1/accounts/a%2Fb%20c/customApps");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("fields")).toBe("title");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("oauth_token")).toBe("oauth");
    expect(url.searchParams.get("access_token")).toBe("at");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("sends the bearer token and honours a per-call API key override", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token-123", apiKey: "client-key" });
    await client.createCustomApp({ account: "1", body: {}, key: "call-key" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("call-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ title: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createCustomApp({ account: "1", body: {} })).resolves.toEqual({ title: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createCustomApp({ account: "1", body: {} }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createCustomApp({ account: "1", body: {} })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createCustomApp({ account: "1", body: {} })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("returns undefined for an empty successful body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createCustomApp({ account: "1", body: {} })).resolves.toBeUndefined();
  });

  test("times out via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 5 });
    await expect(client.createCustomApp({ account: "1", body: {} })).rejects.toThrow("aborted");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.createCustomApp({ account: "1", body: {} }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(CUSTOM_APPS_PATH, { account: "1" })).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl(CUSTOM_APPS_PATH, {})).toThrow("Missing path parameter");
  });

  test("blocks cross-origin path traversal", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/../evil", {})).not.toThrow();
    const url = client.buildUrl("/../evil", {});
    expect(url.origin).toBe("https://playcustomapp.googleapis.com");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`POST ${CUSTOM_APPS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ packageName: "com.example", title: "T" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("create tool missing");
    }
    const result = await tool.handler({ account: "7", body: { title: "T" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"packageName":"com.example","title":"T"}');
    expect(calls[0]?.url).toContain("/accounts/7/customApps");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("playcustomapp_accounts_custom_apps_create", {
      account: "",
      body: {},
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("playcustomapp_accounts_custom_apps_create", {
      account: "1",
      body: { title: "T" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rejects unknown body properties through the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("playcustomapp_accounts_custom_apps_create", {
      account: "1",
      body: { title: "T", bogus: 1 },
    });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
