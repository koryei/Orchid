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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const CREDS = { apiKey: "ap1k3y", apiSecret: "s3cr3t" };

const EMPTY_LIST = {
  count: 0,
  page_size: 10,
  page_index: 0,
  _embedded: { applications: [] },
  _links: { href: "/v1/applications" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /",
      "POST /",
      "DELETE /{app_id}",
      "GET /{app_id}",
      "PUT /{app_id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("retrieveApplications sends credentials and pagination", async () => {
    const payload = {
      count: 1,
      page_size: 10,
      page_index: 0,
      _embedded: { applications: [{ name: "My Application", voice: {}, messages: {} }] },
      _links: { href: "/v1/applications" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.retrieveApplications({ ...CREDS, pageSize: 10, pageIndex: 0 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/applications/");
    expect(url.searchParams.get("api_key")).toBe("ap1k3y");
    expect(url.searchParams.get("api_secret")).toBe("s3cr3t");
    expect(url.searchParams.get("page_size")).toBe("10");
    expect(url.searchParams.get("page_index")).toBe("0");
  });

  test("createApplication posts a JSON body", async () => {
    const created = {
      id: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab",
      name: "My Application",
      voice: { webhooks: [] },
      messages: { webhooks: [] },
      keys: { public_key: "PUBLIC_KEY", private_key: "PRIVATE_KEY" },
    };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createApplication({
      ...CREDS,
      name: "My Application",
      type: "voice",
      answer_url: "https://example.com/webhooks/answer",
    });
    expect(result.id).toBe("aaaaaaaa-bbbb-cccc-dddd-0123456789ab");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.name).toBe("My Application");
    expect(sent.type).toBe("voice");
    expect(sent.answer_url).toBe("https://example.com/webhooks/answer");
  });

  test("retrieveApplication encodes the app id in the path", async () => {
    const app = { id: "app 1", name: "My Application", voice: {}, messages: {} };
    const { fetch, calls } = mockFetch(() => json(app));
    const client = new OrchidClient({ fetch });
    const result = await client.retrieveApplication("app 1", CREDS);
    expect(result.name).toBe("My Application");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/applications/app%201");
    expect(url.searchParams.get("api_key")).toBe("ap1k3y");
  });

  test("updateApplication puts the body to the app path", async () => {
    const updated = { id: "abc", name: "UpdatedApplication", voice: {}, messages: {} };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new OrchidClient({ fetch });
    const result = await client.updateApplication("abc", {
      ...CREDS,
      name: "UpdatedApplication",
      type: "voice",
    });
    expect(result.name).toBe("UpdatedApplication");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/applications/abc");
  });

  test("deleteApplication resolves on 204 no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteApplication("abc")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rejects path traversal in the app id", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteApplication("../admin")).rejects.toThrow("Invalid application id");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(EMPTY_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.retrieveApplications(CREDS)).resolves.toEqual(EMPTY_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.retrieveApplications(CREDS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.retrieveApplications(CREDS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.retrieveApplications(CREDS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.retrieveApplications(CREDS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.retrieveApplications(CREDS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /",
      "POST /",
      "GET /{app_id}",
      "PUT /{app_id}",
      "DELETE /{app_id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("retrieve_applications handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(EMPTY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "retrieve_applications");
    if (!tool) {
      throw new Error("retrieve_applications tool missing");
    }
    const result = await tool.handler({ api_key: "ap1k3y", api_secret: "s3cr3t" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").count).toBe(0);
    expect(calls).toHaveLength(1);
  });

  test("create_application validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc", name: "App" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_application", {
      api_key: "k",
      api_secret: "s",
      name: "App",
      type: "fax",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_application", {
      api_key: "k",
      api_secret: "s",
      name: "App",
      type: "messages",
      status_url: "https://example.com/webhooks/status",
    });
    expect(ok.isError).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.type).toBe("messages");
    expect(sent.status_url).toBe("https://example.com/webhooks/status");
  });

  test("delete_application handler reports the deleted id", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_application", { app_id: "abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted abc");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("update_application handler strips app_id from the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc", name: "Renamed" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_application", {
      app_id: "abc",
      api_key: "k",
      api_secret: "s",
      name: "Renamed",
      type: "voice",
    });
    expect(result.isError).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.app_id).toBeUndefined();
    expect(sent.name).toBe("Renamed");
  });

  test("retrieve_application handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("retrieve_application", {
      app_id: "abc",
      api_key: "k",
      api_secret: "s",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
