import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Schedule,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg";
const ACCOUNT = "myAutomationAccount33";
const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/schedules";
const COLLECTION = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/schedules`;
const ITEM = `${COLLECTION}/mySchedule`;
const scope = { subscriptionId: SUB, resourceGroupName: RG, automationAccountName: ACCOUNT };
const sampleSchedule: Schedule = {
  id: ITEM,
  name: "mySchedule",
  properties: { frequency: "Hour", interval: 1, isEnabled: true, timeZone: "UTC" },
};

describe("SDK endpoint manifest", () => {
  test("covers all 5 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`GET ${COLLECTION_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${COLLECTION_TEMPLATE}/{scheduleName}`);
    expect(keys).toContain(`GET ${COLLECTION_TEMPLATE}/{scheduleName}`);
    expect(keys).toContain(`PATCH ${COLLECTION_TEMPLATE}/{scheduleName}`);
    expect(keys).toContain(`PUT ${COLLECTION_TEMPLATE}/{scheduleName}`);
    expect(new Set(keys).size).toBe(5);
  });
});

describe("OrchidClient", () => {
  test("listSchedules sends api-version and decodes the payload", async () => {
    const payload = { value: [sampleSchedule], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listSchedules(scope)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSchedule targets the item path using client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSchedule));
    const client = createClient({ fetch, ...scope });
    const result = await client.getSchedule({ scheduleName: "mySchedule" });
    expect(result.name).toBe("mySchedule");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateSchedule PUTs the JSON body", async () => {
    const body = {
      name: "mySchedule",
      properties: { frequency: "Hour" as const, interval: 1, startTime: "2017-03-27T17:28:00+00:00", timeZone: "UTC" },
    };
    const { fetch, calls } = mockFetch(() => json(sampleSchedule, 201));
    const client = new OrchidClient({ fetch, ...scope });
    const result = await client.createOrUpdateSchedule({ scheduleName: "mySchedule", body });
    expect(result.name).toBe("mySchedule");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateSchedule PATCHes and deleteSchedule DELETEs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleSchedule) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, ...scope });
    const updated = await client.updateSchedule({
      scheduleName: "mySchedule",
      body: { name: "mySchedule", properties: { isEnabled: false } },
    });
    expect(updated.name).toBe("mySchedule");
    await expect(client.deleteSchedule({ scheduleName: "mySchedule" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(ITEM);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSchedules(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSchedules(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listSchedules(scope)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listSchedules(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe segments and missing scope parameters", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(COLLECTION)).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listSchedules()).toThrow("subscriptionId");
    expect(() => client.getSchedule({ ...scope, scheduleName: "../../etc/passwd" })).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("schedule_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSchedule));
    const tools = createMcpTools(new OrchidClient({ fetch, ...scope }));
    const tool = tools.find((entry) => entry.name === "schedule_get");
    if (!tool) {
      throw new Error("schedule_get tool missing");
    }
    const result = await tool.handler({ scheduleName: "mySchedule" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleSchedule));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
  });

  test("schedule_create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, ...scope }));
    const invalid = await server.callTool("schedule_create_or_update", { scheduleName: "mySchedule" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("schedule_create_or_update", {
      scheduleName: "mySchedule",
      body: { name: "mySchedule", properties: { frequency: "Hour", startTime: "2017-03-27T17:28:00+00:00" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("schedule_list handler serialises the paged payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleSchedule] }));
    const server = createMcpServer(new OrchidClient({ fetch, ...scope }));
    const result = await server.callTool("schedule_list_by_automation_account", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [sampleSchedule] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2015-10-31");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
