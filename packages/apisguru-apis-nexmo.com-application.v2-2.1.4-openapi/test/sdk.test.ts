import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Application,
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

const SAMPLE_APP: Application = {
  id: "78d335fa-323d-0114-9c3d-d6f0d48968cf",
  name: "My Application",
  capabilities: { voice: { webhooks: { answer_url: { address: "https://example.com/answer" } } } },
  privacy: { improve_ai: true },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /",
      "POST /",
      "DELETE /{id}",
      "GET /{id}",
      "PUT /{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listApplications sends pagination query params and basic auth", async () => {
    const collection = { page: 1, page_size: 10, total_items: 1, total_pages: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, apiKey: "key", apiSecret: "secret" });
    const result = await client.listApplications({ page_size: 10, page: 1 });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.nexmo.com");
    expect(url.pathname).toBe("/v2/applications/");
    expect(url.searchParams.get("page_size")).toBe("10");
    expect(url.searchParams.get("page")).toBe("1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("key:secret")}`);
  });

  test("createApplication posts a JSON body and returns the created application", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_APP, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const created = await client.createApplication({
      name: "My Application",
      capabilities: { vbc: {} },
    });
    expect(created).toEqual(SAMPLE_APP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "My Application",
      capabilities: { vbc: {} },
    });
  });

  test("getApplication escapes the id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_APP));
    const client = new OrchidClient({ fetch });
    const app = await client.getApplication("a/b c");
    expect(app.name).toBe("My Application");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/applications/a%2Fb%20c");
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateApplication issues PUT with the payload body", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_APP));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateApplication("abc-123", { name: "Renamed" });
    expect(updated.id).toBe(SAMPLE_APP.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/applications/abc-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Renamed" });
  });

  test("deleteApplication resolves undefined for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteApplication("abc-123")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_APP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplication("abc")).resolves.toEqual(SAMPLE_APP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApplications().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 credential errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getApplication("abc")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listApplications()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listApplications({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and empty path params", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ fetch });
    await expect(httpsClient.getApplication("")).rejects.toThrow("must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /",
      "POST /",
      "GET /{id}",
      "PUT /{id}",
      "DELETE /{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_applications handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ page: 1, page_size: 2 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_applications");
    if (!tool) {
      throw new Error("list_applications tool missing");
    }
    const result = await tool.handler({ page: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"page":1,"page_size":2}');
  });

  test("create_application validates input and forwards the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_APP, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_application", { name: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_application", {
      name: "My Application",
      privacy: { improve_ai: false },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "My Application",
      privacy: { improve_ai: false },
    });
  });

  test("get_application reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "Not Found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_application", { id: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("update_application and delete_application call the matching SDK methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SAMPLE_APP)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("update_application", { id: "abc", name: "Renamed" });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("delete_application", { id: "abc" });
    expect(deleted.content[0]?.text).toBe("204 No Content");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
