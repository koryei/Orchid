import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SPEC_ENDPOINTS = [
  "GET /api/docs/Swagger",
  "DELETE /v1/events/",
  "GET /v1/events/",
  "PATCH /v1/events/",
  "POST /v1/events/",
  "GET /v1/events/info",
  "GET /v1/financials/event_costs",
  "GET /v1/financials/misc_annual_expense_costs",
  "GET /v1/references/event_cost_types",
  "GET /v1/references/event_custom_fields",
  "GET /v1/references/event_participation_types",
  "GET /v1/references/event_tags",
  "GET /v1/references/users_and_resources",
  "DELETE /v1/tasks/",
  "GET /v1/tasks/",
  "PATCH /v1/tasks/",
  "POST /v1/tasks/",
  "DELETE /v1/tasks/comment",
  "GET /v1/tasks/comment",
  "PATCH /v1/tasks/comment",
  "POST /v1/tasks/comment",
  "GET /v1/tasks/comments",
  "GET /v1/tasks/info",
];

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("MCP tool catalogue mirrors the SDK endpoints", () => {
    const sdk = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    const mcp = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(mcp).toEqual(sdk);
  });
});

describe("OrchidClient", () => {
  test("getSwaggerDoc hits GET /api/docs/Swagger and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ swagger: "2.0", paths: {} }));
    const client = new OrchidClient({ fetch });
    const doc = await client.getSwaggerDoc();
    expect(doc).toEqual({ swagger: "2.0", paths: {} });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.toString()).toBe("https://api.exhibitday.com/api/docs/Swagger");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listEvents sends filters as headers and custom field filters as query params", async () => {
    const { fetch, calls } = mockFetch(() => json("[]"));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.listEvents({
      filter_by_event_name_contains_text: "International",
      hydrate_custom_fields: "true",
      filter_by_custom_event_field__custom_NNNNNN: "Northeast",
      filter_by_integration_metadata_field_1: "ext-42",
    });
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("api_key")).toBe("client-key");
    expect(call?.headers.get("filter_by_event_name_contains_text")).toBe("International");
    expect(call?.headers.get("hydrate_custom_fields")).toBe("true");
    expect(call?.url.searchParams.get("filter_by_custom_event_field__custom_NNNNNN")).toBe("Northeast");
    expect(call?.url.searchParams.get("filter_by_integration_metadata_field_1")).toBe("ext-42");
  });

  test("createEvent posts required headers", async () => {
    const { fetch, calls } = mockFetch(() => json("created"));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    const result = await client.createEvent({ name: "CES", start_date: "2024-01-09", end_date: "2024-01-12" });
    expect(result).toBe("created");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("name")).toBe("CES");
    expect(calls[0]?.headers.get("start_date")).toBe("2024-01-09");
    expect(calls[0]?.headers.get("end_date")).toBe("2024-01-12");
  });

  test("updateEvent and deleteEvent address the events collection by id", async () => {
    const { fetch, calls } = mockFetch(() => json("ok"));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.updateEvent({ id: 7, name: "Renamed", website_url: "https://example.test" });
    await client.deleteEvent({ id: 7 });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("id")).toBe("7");
    expect(calls[0]?.headers.get("name")).toBe("Renamed");
    expect(calls[0]?.url.searchParams.get("website_url")).toBe("https://example.test");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("id")).toBe("7");
  });

  test("getEventInfo, listEventCosts and listMiscAnnualExpenseCosts hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json("{}"));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.getEventInfo({ id: 3 });
    await client.listEventCosts({ filter_by_event_id: 3 });
    await client.listMiscAnnualExpenseCosts({ budget_year: 2023 });
    expect(calls.map((c) => c.url.pathname)).toEqual([
      "/v1/events/info",
      "/v1/financials/event_costs",
      "/v1/financials/misc_annual_expense_costs",
    ]);
    expect(calls[0]?.headers.get("id")).toBe("3");
    expect(calls[1]?.headers.get("filter_by_event_id")).toBe("3");
    expect(calls[2]?.headers.get("budget_year")).toBe("2023");
  });

  test("reference endpoints forward the api key header", async () => {
    const { fetch, calls } = mockFetch(() => json("[]"));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.listEventCostTypes();
    await client.listEventCustomFields();
    await client.listEventParticipationTypes();
    await client.listEventTags();
    await client.listUsersAndResources();
    expect(calls.map((c) => c.url.pathname)).toEqual([
      "/v1/references/event_cost_types",
      "/v1/references/event_custom_fields",
      "/v1/references/event_participation_types",
      "/v1/references/event_tags",
      "/v1/references/users_and_resources",
    ]);
    expect(calls.every((c) => c.headers.get("api_key") === "k")).toBe(true);
  });

  test("task endpoints split header and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json("ok"));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.listTasks({ filter_by_incomplete_only: "true", filter_by_integration_metadata_field_2: "m2" });
    await client.createTask({ name: "Order booth", event_id: 9, details: "plain" });
    await client.updateTask({ id: 4, is_completed: "true" });
    await client.deleteTask({ id: 4 });
    await client.getTaskInfo({ id: 4 });
    expect(calls[0]?.headers.get("filter_by_incomplete_only")).toBe("true");
    expect(calls[0]?.url.searchParams.get("filter_by_integration_metadata_field_2")).toBe("m2");
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.headers.get("event_id")).toBe("9");
    expect(calls[1]?.url.searchParams.get("details")).toBe("plain");
    expect(calls[2]?.method).toBe("PATCH");
    expect(calls[2]?.headers.get("is_completed")).toBe("true");
    expect(calls[3]?.method).toBe("DELETE");
    expect(calls[4]?.url.pathname).toBe("/v1/tasks/info");
  });

  test("task comment endpoints cover create, read, update, delete and list", async () => {
    const { fetch, calls } = mockFetch(() => json("ok"));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.createTaskComment({ task_id: 1, comment: "hello" });
    await client.getTaskComment({ id: 2 });
    await client.updateTaskComment({ id: 2, comment: "edited" });
    await client.deleteTaskComment({ id: 2 });
    await client.listTaskComments({ filter_by_task_id: 1, hydrate_task: "true" });
    expect(calls.map((c) => c.method)).toEqual(["POST", "GET", "PATCH", "DELETE", "GET"]);
    expect(calls[0]?.headers.get("task_id")).toBe("1");
    expect(calls[0]?.url.searchParams.get("comment")).toBe("hello");
    expect(calls[1]?.headers.get("id")).toBe("2");
    expect(calls[2]?.headers.get("id")).toBe("2");
    expect(calls[2]?.url.searchParams.get("comment")).toBe("edited");
    expect(calls[4]?.url.pathname).toBe("/v1/tasks/comments");
    expect(calls[4]?.headers.get("filter_by_task_id")).toBe("1");
    expect(calls[4]?.headers.get("hydrate_task")).toBe("true");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["ok"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listEventTags()).resolves.toEqual(["ok"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listEventTags().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listEvents()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text when a successful body is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("plain", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const value: JsonValue = await client.getTaskInfo({ id: 1 });
    expect(value).toBe("plain");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listEvents({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/events/")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json("ok"));
    const injectable = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(injectable.createEvent({ name: "a\r\nb", start_date: "2024-01-01", end_date: "2024-01-02" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("every tool has a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(SPEC_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("list_events handler executes the SDK call and serialises the result", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, name: "CES" }]));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "list_events");
    if (!tool) {
      throw new Error("list_events tool missing");
    }
    const result = await tool.handler({ filter_by_event_name_contains_text: "CE" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":1,\"name\":\"CES\"}]");
    expect(calls[0]?.headers.get("filter_by_event_name_contains_text")).toBe("CE");
  });

  test("create_event validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_event", { name: "CES" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_event", {
      name: "CES",
      start_date: "2024-01-09",
      end_date: "2024-01-12",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_task_comment handler issues the DELETE request", async () => {
    const { fetch, calls } = mockFetch(() => json("ok"));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: "k" }));
    const result = await server.callTool("delete_task_comment", { id: 11 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("id")).toBe("11");
    expect(calls[0]?.url.pathname).toBe("/v1/tasks/comment");
  });

  test("unknown tools return an error result and listTools exposes every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
