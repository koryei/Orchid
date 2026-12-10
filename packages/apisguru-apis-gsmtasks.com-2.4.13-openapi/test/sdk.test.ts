import { describe, expect, test } from "bun:test";
import { ApiError, GsmtasksClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, buildInputSchema, createTool, findTool, pathParamNames } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

const BASE = "https://mock.gsmtasks.test";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(
  responses: Response[]
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ detail: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every declared operation without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(261);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /tasks/{id}/accept/")).toBe(true);
    expect(keys.has("GET /docs/schema/")).toBe(true);
    expect(keys.has("DELETE /users/{id}/on_duty/")).toBe(true);
  });

  test("MCP_TOOLS mirror the SDK manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].every((key) => mcpKeys.has(key))).toBe(true);
    expect(findTool("tasks_accept_create")?.path).toBe("/tasks/{id}/accept/");
  });

  test("path parameter names are extracted from templates", () => {
    expect(pathParamNames("/tasks/{id}/accept/")).toEqual(["id"]);
    expect(pathParamNames("/worker_features/{user_id}/")).toEqual(["user_id"]);
    expect(pathParamNames("/accounts/")).toEqual([]);
  });
});

describe("GsmtasksClient", () => {
  test("issues a GET with query filters and token auth", async () => {
    const mock = makeFetch([jsonResponse({ results: [{ id: "t1" }], count: 1 })]);
    const sdk = createClient({ baseUrl: BASE, token: "secret-token", fetch: mock.fetch });
    const data = await sdk.request<{ count: number }>("GET", "/tasks/", {
      query: { page_size: 25, state__in: "todo,assigned", cursor: undefined },
    });

    expect(data.count).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Token secret-token");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/tasks/");
    expect(url.searchParams.get("page_size")).toBe("25");
    expect(url.searchParams.get("state__in")).toBe("todo,assigned");
    expect(url.searchParams.has("cursor")).toBe(false);
  });

  test("substitutes and encodes path parameters", async () => {
    const mock = makeFetch([jsonResponse({ id: "abc" })]);
    const sdk = new GsmtasksClient({ baseUrl: BASE, fetch: mock.fetch });
    await sdk.request("POST", "/tasks/{id}/accept/", { pathParams: { id: "a b/c" } });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/tasks/a%20b%2Fc/accept/");
  });

  test("serialises a JSON body for create operations", async () => {
    const mock = makeFetch([jsonResponse({ id: "new" }, 201)]);
    const sdk = createClient({ baseUrl: BASE, fetch: mock.fetch });
    const created = await sdk.request<{ id: string }>("POST", "/clients/", {
      body: { name: "Acme", active: true },
    });

    expect(created.id).toBe("new");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ name: "Acme", active: true }));
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "throttled" }, 429, { "Retry-After": "0" }),
      jsonResponse({ ok: true }),
    ]);
    const sdk = createClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1 });
    const data = await sdk.request<{ ok: boolean }>("GET", "/accounts/");

    expect(data.ok).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to the retry budget", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse({ ok: true }),
    ]);
    const sdk = createClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const data = await sdk.request<{ ok: boolean }>("GET", "/addons/");

    expect(data.ok).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ detail: "Not found." }, 404)]);
    const sdk = createClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1 });

    let caught: ApiError | undefined;
    try {
      await sdk.request("GET", "/tasks/{id}/", { pathParams: { id: "missing" } });
    } catch (error) {
      if (error instanceof ApiError) caught = error;
      else throw error;
    }

    expect(caught?.status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a missing path parameter before any request", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const sdk = createClient({ baseUrl: BASE, fetch: mock.fetch });

    let message = "";
    try {
      await sdk.request("GET", "/tasks/{id}/");
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }

    expect(message).toContain("Missing path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("returns raw text for non-JSON payloads", async () => {
    const mock = makeFetch([
      new Response("plain-text-body", { status: 200, headers: { "Content-Type": "text/plain" } }),
    ]);
    const sdk = createClient({ baseUrl: BASE, fetch: mock.fetch });
    const data = await sdk.request<string>("GET", "/scenes/dashboard/");

    expect(data).toBe("plain-text-body");
  });
});

describe("MCP tool handlers", () => {
  test("handler validates input and calls the matching SDK route", async () => {
    const mock = makeFetch([jsonResponse({ id: "task-1", state: "accepted" })]);
    const endpoint = SDK_ENDPOINTS.find(
      (entry) => entry.method === "POST" && entry.path === "/tasks/{id}/accept/"
    );
    expect(endpoint).toBeDefined();
    if (!endpoint) return;
    const tool = createTool(endpoint, { baseUrl: BASE, fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      pathParams: { id: "task-1" },
      query: { format: "json" },
      body: { note: "ok" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual({ id: "task-1", state: "accepted" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tasks/task-1/accept/");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("schema rejects unknown properties and empty path params", () => {
    const schema = buildInputSchema("/webhooks/{id}/active/");
    expect(schema.safeParse({ pathParams: { id: "w1" }, extra: true }).success).toBe(false);
    expect(schema.safeParse({ pathParams: { id: "" } }).success).toBe(false);
    expect(schema.safeParse({ pathParams: { id: "w1" } }).success).toBe(true);
  });
});
