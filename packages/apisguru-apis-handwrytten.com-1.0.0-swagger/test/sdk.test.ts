import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

interface SpecDoc {
  paths?: Record<string, Record<string, unknown>>;
}

function specEndpoints(): string[] {
  const specUrl = new URL(
    "../../../specs/valid/apisguru-apis-handwrytten.com-1.0.0-swagger.json",
    import.meta.url
  );
  const doc = JSON.parse(readFileSync(specUrl, "utf8")) as SpecDoc;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (ops[method] && typeof ops[method] === "object") {
        out.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return out.sort();
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    const expected = specEndpoints();
    expect(expected.length).toBe(30);
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(actual).toEqual(expected);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with unique names", () => {
    const expected = specEndpoints();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(actual).toEqual(expected);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("OrchidClient", () => {
  test("login posts a JSON body to /auth/authorization", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "OK", uid: "session-uid", user_id: 979877, free_cards: 1 })
    );
    const client = createClient({ fetch });
    const session = await client.login({ login: "joe@bloggs.com", password: "secret" });
    expect(session.uid).toBe("session-uid");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.handwrytten.com/v1/auth/authorization");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      login: "joe@bloggs.com",
      password: "secret",
    });
  });

  test("GET endpoints send no body and no JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "astBecca", label: "Chill Charity" }]));
    const client = new OrchidClient({ fetch });
    const fonts = await client.fontsList();
    expect(fonts).toEqual([{ id: "astBecca", label: "Chill Charity" }]);
    expect(calls[0]?.url).toBe("https://api.handwrytten.com/v1/fonts/list");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("listCards forwards the filter payload", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 42, name: "Thank you", price: 3.5 }]));
    const client = new OrchidClient({ fetch });
    const cards = await client.listCards({ category_id: 14, uid: "abc123" });
    expect(cards).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.handwrytten.com/v1/cards/list");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ category_id: 14, uid: "abc123" });
  });

  test("singleStepOrder keeps the required fields and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "OK", response: { id: 42, for_free: true } })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.singleStepOrder({
      uid: "abc123",
      card_id: 3404,
      message: "Dear Frank,\nThanks!",
      recipient_name: "Cosmo Spacely",
    });
    expect(result.response?.id).toBe(42);
    expect(calls[0]?.url).toBe("https://example.test/api/orders/singleStepOrder");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      uid: "abc123",
      card_id: 3404,
      message: "Dear Frank,\nThanks!",
      recipient_name: "Cosmo Spacely",
    });
  });

  test("uploadCustomLogo sends multipart form data without a JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", id: 23124 }));
    const client = new OrchidClient({ fetch });
    const upload = await client.uploadCustomLogo({
      file: new Blob(["image-bytes"]),
      type: "cover",
      uid: "abc123",
    });
    expect(upload.id).toBe(23124);
    expect(calls[0]?.body instanceof FormData).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    const form = calls[0]?.body as FormData;
    expect(form.get("type")).toBe("cover");
    expect(form.get("uid")).toBe("abc123");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCountries()).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTemplates().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad uid" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.recipientsList({ uid: "abc123" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTemplateCategories()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getGiftCardDetails({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and keeps hostile paths on the base origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/fonts/list")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    expect(client.buildUrl("/../evil.test/fonts/list").origin).toBe("https://api.handwrytten.com");
    expect(client.buildUrl("cards/list").pathname).toBe("/v1/cards/list");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });
    await expect(client.getCountries()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("every tool has a strict Zod schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("login handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ status: "OK", uid: "session-uid" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "login");
    if (!tool) {
      throw new Error("login tool missing");
    }
    const result = await tool.handler({ login: "joe@bloggs.com", password: "secret" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"OK\",\"uid\":\"session-uid\"}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad uid" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("single_step_order", { uid: "abc123" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("single_step_order", {
      uid: "abc123",
      card_id: 3404,
      message: "Hello",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("GET tools send no body while POST tools keep their payload", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("list_templates", {});
    await server.callTool("list_templates_authorized", { category_id: 12 });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ category_id: 12 });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
