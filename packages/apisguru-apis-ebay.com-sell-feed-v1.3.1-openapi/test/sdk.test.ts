import { describe, expect, test } from "bun:test";
import { ApiError, EbayFeedClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  TaskIdInput,
  createGetOrderTaskTool,
  createGetScheduleTool,
  createGetTasksTool,
  createUploadFileTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

const TASKS_SAMPLE = {
  href: "https://api.ebay.com/sell/feed/v1/task",
  limit: 10,
  offset: 0,
  total: 1,
  tasks: [
    {
      taskId: "TASK-1",
      feedType: "LMS_ORDER_REPORT",
      status: "COMPLETED",
      schemaVersion: "1113",
      creationDate: "2024-01-01T00:00:00.000Z",
    },
  ],
};

const SCHEDULE_SAMPLE = {
  scheduleId: "SCHEDULE-1",
  feedType: "LMS_ORDER_REPORT",
  scheduleTemplateId: "TEMPLATE-1",
  status: "ACTIVE",
  scheduleName: "daily orders",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ message: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all 23 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(23);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(tool?.operationId).toBe(endpoint.operationId);
    }
    expect(MCP_TOOLS.length).toBe(23);
    expect(findTool("upload_file")?.path).toBe("/task/{task_id}/upload_file");
  });
});

describe("EbayFeedClient", () => {
  test("getTasks sends feed_type, limit, offset and look_back_days as query parameters", async () => {
    const mock = makeFetch([jsonResponse(TASKS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getTasks({ feed_type: "LMS_ORDER_REPORT", limit: "10", offset: "0", look_back_days: "7" });

    expect(result.tasks?.[0]?.taskId).toBe("TASK-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ebay.com");
    expect(url.pathname).toBe("/sell/feed/v1/task");
    expect(url.searchParams.get("feed_type")).toBe("LMS_ORDER_REPORT");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("look_back_days")).toBe("7");
  });

  test("getOrderTask encodes the path parameter and resolves the template", async () => {
    const mock = makeFetch([jsonResponse({ taskId: "TASK 1", status: "COMPLETED" })]);
    const client = new EbayFeedClient({ fetch: mock.fetch, baseUrl: "https://example.test/sell/feed/v1" });
    const result = await client.getOrderTask({ taskId: "TASK 1" });

    expect(result.taskId).toBe("TASK 1");
    expect(mock.calls[0]?.url).toBe("https://example.test/sell/feed/v1/order_task/TASK%201");
  });

  test("getSchedule rejects path traversal in the schedule id before any request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getSchedule({ scheduleId: "../admin" })).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("createTask posts JSON with a bearer token and the marketplace header", async () => {
    const mock = makeFetch([jsonResponse({}, 202)]);
    const client = createClient({ fetch: mock.fetch, getAccessToken: async () => "token-123" });
    await client.createTask({ body: { feedType: "LMS_ORDER_ACK", schemaVersion: "1113" }, marketplaceId: "EBAY_US" });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(call?.body))).toEqual({ feedType: "LMS_ORDER_ACK", schemaVersion: "1113" });
  });

  test("deleteSchedule sends DELETE and tolerates an empty 204 body", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteSchedule({ scheduleId: "SCHEDULE-1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/feed/v1/schedule/SCHEDULE-1");
  });

  test("getResultFile returns the binary payload and content disposition", async () => {
    const mock = makeFetch([
      rawResponse("taskId,status\n1,COMPLETED\n", 200, {
        "Content-Type": "text/csv",
        "content-disposition": 'attachment; filename="report.csv"',
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const file = await client.getResultFile({ taskId: "TASK-1" });

    expect(file.contentType).toBe("text/csv");
    expect(file.contentDisposition).toContain("report.csv");
    expect(new TextDecoder().decode(file.data)).toContain("COMPLETED");
  });

  test("getTasks retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ message: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(TASKS_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getTasks({ feed_type: "LMS_ORDER_REPORT" });

    expect(result.total).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("getSchedule throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ message: "not found" }] }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSchedule({ scheduleId: "MISSING" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });
});

describe("MCP tool handlers", () => {
  test("get_tasks handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(TASKS_SAMPLE)]);
    const tool = createGetTasksTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ limit: "5", feed_type: "LMS_ORDER_REPORT" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.total).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("get_order_task handler forwards the task id into the path", async () => {
    const mock = makeFetch([jsonResponse({ taskId: "TASK-9", status: "COMPLETED" })]);
    const tool = createGetOrderTaskTool({ fetch: mock.fetch });
    const result = await tool.handler({ taskId: "TASK-9" });

    expect(result.status).toBe("COMPLETED");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/feed/v1/order_task/TASK-9");
  });

  test("get_schedule handler returns the parsed schedule response", async () => {
    const mock = makeFetch([jsonResponse(SCHEDULE_SAMPLE)]);
    const tool = createGetScheduleTool({ fetch: mock.fetch });
    const result = await tool.handler({ scheduleId: "SCHEDULE-1" });

    expect(result.scheduleName).toBe("daily orders");
    expect(mock.calls.length).toBe(1);
  });

  test("upload_file handler sends multipart form data to the task path", async () => {
    const mock = makeFetch([jsonResponse({ status: "queued" })]);
    const tool = createUploadFileTool({ fetch: mock.fetch });
    const result = await tool.handler({ taskId: "TASK-1", fileName: "input.csv", content: "sku,qty\nA,1\n" });

    expect(result).toEqual({ status: "queued" });
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/sell/feed/v1/task/TASK-1/upload_file");
    expect(call?.body instanceof FormData).toBe(true);
    const uploaded = (call?.body as FormData).get("file");
    expect(uploaded instanceof Blob).toBe(true);
    expect(await (uploaded as Blob).text()).toBe("sku,qty\nA,1\n");
  });

  test("schemas reject empty required identifiers and unknown properties", () => {
    expect(TaskIdInput.safeParse({ taskId: "" }).success).toBe(false);
    expect(TaskIdInput.safeParse({ taskId: "T-1", unexpected: true }).success).toBe(false);
    expect(TaskIdInput.safeParse({ taskId: "T-1" }).success).toBe(true);
  });
});
