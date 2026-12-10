import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JobSchedule,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const scope = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  automationAccountName: "ContoseAutomationAccount",
};
const jobScheduleId = "0fa462ba-3aa2-4138-83ca-9ebc3bc55cdc";
const collectionTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobSchedules";
const itemTemplate = `${collectionTemplate}/{jobScheduleId}`;
const base =
  "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/ContoseAutomationAccount/jobSchedules";

const sampleSchedule: JobSchedule = {
  id: `${base}/${jobScheduleId}`,
  properties: {
    jobScheduleId,
    runbook: { name: "TestRunbook" },
    schedule: { name: "ScheduleNameGoesHere" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${collectionTemplate}`,
      `DELETE ${itemTemplate}`,
      `GET ${itemTemplate}`,
      `PUT ${itemTemplate}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listJobSchedules hits the collection path with api-version and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleSchedule], nextLink: "next" }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.listJobSchedules({ ...scope, filter: "name eq 'x'" });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(base);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("getJobSchedule encodes the job schedule id and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSchedule));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getJobSchedule({ ...scope, jobScheduleId, apiVersion: "2020-01-01" });
    expect(result.properties?.jobScheduleId).toBe(jobScheduleId);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${base}/${jobScheduleId}`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("createJobSchedule PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSchedule, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { runbook: { name: "TestRunbook" }, schedule: { name: "Sched" } } };
    const created = await client.createJobSchedule({ ...scope, jobScheduleId, body });
    expect(created.id).toBe(sampleSchedule.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteJobSchedule resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteJobSchedule({ ...scope, jobScheduleId });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/${jobScheduleId}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(sampleSchedule)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJobSchedule({ ...scope, jobScheduleId })).resolves.toEqual(sampleSchedule);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJobSchedule({ ...scope, jobScheduleId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listJobSchedules(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getJobSchedule({ ...scope, jobScheduleId })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getJobSchedule({ ...scope, jobScheduleId }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/jobSchedules")).toThrow("Unsupported protocol");
    const strict = new OrchidClient();
    expect(() => strict.getJobSchedule({ ...scope, jobScheduleId: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listJobSchedules(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${collectionTemplate}`,
      `GET ${itemTemplate}`,
      `PUT ${itemTemplate}`,
      `DELETE ${itemTemplate}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_schedule_list_by_automation_account handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleSchedule] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_schedule_list_by_automation_account");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { value: JobSchedule[] };
    expect(parsed.value[0]?.id).toBe(sampleSchedule.id);
  });

  test("job_schedule_create validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSchedule, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("job_schedule_create", { ...scope, jobScheduleId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("job_schedule_create", {
      ...scope,
      jobScheduleId,
      body: { properties: { runbook: { name: "r" }, schedule: { name: "s" } } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");

    const failing = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ code: "Bad" }, 400)).fetch }));
    const failure = await failing.callTool("job_schedule_get", { ...scope, jobScheduleId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("job_schedule_delete handler and unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 200 })).fetch }));
    const deleted = await server.callTool("job_schedule_delete", { ...scope, jobScheduleId });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
