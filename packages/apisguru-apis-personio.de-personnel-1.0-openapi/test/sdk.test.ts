import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PersonioClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CreateTimeOffInput,
  ListAttendancesInput,
  MCP_TOOLS,
  createMcpTools,
  findTool,
  listAttendancesTool,
  getTimeOffTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const ATTENDANCES = {
  success: true,
  data: [
    {
      id: 1234,
      type: "AttendancePeriod",
      attributes: {
        employee: 325659,
        date: "2017-01-17",
        start_time: "9:00",
        end_time: "18:00",
        break: 50,
        comment: "I was productive as hell",
        is_holiday: false,
        is_on_time_off: false,
        updated_at: "2017-01-17T16:41:08+00:00",
      },
    },
  ],
  limit: 200,
  offset: 0,
};

const EMPLOYEE = {
  type: "Employee",
  attributes: [{ label: "First name", value: "Andreas" }],
};

const TIME_OFF = {
  success: true,
  data: {
    type: "TimeOffPeriod",
    attributes: { id: 12345, status: "approved", days_count: 3 },
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 13 Personio operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(13);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /company/attendances");
    expect(keys).toContain("POST /company/attendances");
    expect(keys).toContain("DELETE /company/attendances/{id}");
    expect(keys).toContain("PATCH /company/attendances/{id}");
    expect(keys).toContain("GET /company/employees");
    expect(keys).toContain("POST /company/employees");
    expect(keys).toContain("GET /company/employees/{employee_id}");
    expect(keys).toContain("GET /company/employees/{employee_id}/profile-picture/{width}");
    expect(keys).toContain("GET /company/time-off-types");
    expect(keys).toContain("GET /company/time-offs");
    expect(keys).toContain("POST /company/time-offs");
    expect(keys).toContain("DELETE /company/time-offs/{id}");
    expect(keys).toContain("GET /company/time-offs/{id}");
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(13);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_time_off")?.path).toBe("/company/time-offs/{id}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("PersonioClient", () => {
  test("lists attendances with period, employee and pagination query parameters", async () => {
    const mock = makeFetch([jsonResponse(ATTENDANCES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAttendances({
      start_date: "2017-01-01",
      end_date: "2017-01-31",
      employees: [325659, 325660],
      limit: 50,
      offset: 10,
    });

    expect(result.success).toBe(true);
    expect(result.limit).toBe(200);
    expect(result.data?.[0]?.attributes?.employee).toBe(325659);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.personio.de");
    expect(url.pathname).toBe("/v1/company/attendances");
    expect(url.searchParams.get("start_date")).toBe("2017-01-01");
    expect(url.searchParams.get("end_date")).toBe("2017-01-31");
    expect(url.searchParams.getAll("employees")).toEqual(["325659", "325660"]);
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("offset")).toBe("10");
  });

  test("creates attendances with a JSON body", async () => {
    const mock = makeFetch([jsonResponse({ success: true, data: { id: [1, 2], message: "success" } })]);
    const client = new PersonioClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    const result = await client.createAttendances({
      attendances: [
        {
          employee: 1234,
          date: "2017-01-18",
          start_time: "08:00",
          end_time: "18:00",
          break: 120,
          comment: "Long day",
        },
      ],
    });

    expect(result.data?.id).toEqual([1, 2]);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}").attendances[0].employee).toBe(1234);
    expect(call?.url).toBe("https://example.test/v1/company/attendances");
  });

  test("deletes and updates an attendance period by id", async () => {
    const mock = makeFetch([
      jsonResponse({ success: true, data: { message: "The attendance period was deleted." } }),
      jsonResponse({ success: true, data: { message: "The attendance period was updated." } }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const deleted = await client.deleteAttendance(42);
    expect(deleted.success).toBe(true);
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/company/attendances/42");

    const updated = await client.updateAttendance(42, { break: 35, start_time: "9:00", end_time: "12:00" });
    expect(updated.success).toBe(true);
    expect(mock.calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}").break).toBe(35);
  });

  test("lists employees and fetches a single employee", async () => {
    const mock = makeFetch([
      jsonResponse({ success: true, data: [EMPLOYEE] }),
      jsonResponse({ success: true, data: EMPLOYEE }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const list = await client.listEmployees();
    expect(list.data?.[0]?.attributes?.[0]?.value).toBe("Andreas");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/company/employees");

    const single = await client.getEmployee(83752);
    expect(single.data?.type).toBe("Employee");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/v1/company/employees/83752");
  });

  test("creates an employee using form-urlencoded encoding", async () => {
    const mock = makeFetch([jsonResponse({ success: true, data: { id: 81723, message: "success" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createEmployee({
      "employee[email]": "jane@example.org",
      "employee[first_name]": "Jane",
      "employee[last_name]": "Doe",
      "employee[gender]": "female",
      "employee[weekly_hours]": 40,
    });

    expect(result.data?.id).toBe(81723);
    const call = mock.calls[0];
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("employee[email]")).toBe("jane@example.org");
    expect(form.get("employee[gender]")).toBe("female");
    expect(form.get("employee[weekly_hours]")).toBe("40");
  });

  test("downloads the employee profile picture as a binary payload", async () => {
    const png = new Uint8Array([137, 80, 78, 71]);
    const mock = makeFetch([new Response(png, { status: 200, headers: { "Content-Type": "image/png" } })]);
    const client = createClient({ fetch: mock.fetch });
    const picture = await client.getEmployeeProfilePicture(83752, 75);

    expect(picture.byteLength).toBe(4);
    expect(new Uint8Array(picture)[0]).toBe(137);
    const call = mock.calls[0];
    expect(call?.headers.get("Accept")).toBe("image/png");
    expect(new URL(call?.url ?? "").pathname).toBe("/v1/company/employees/83752/profile-picture/75");
  });

  test("lists time-off types and time-off periods with pagination", async () => {
    const mock = makeFetch([
      jsonResponse({ success: true, data: [{ id: 1234, type: "TimeOffType", attributes: { name: "Paid vacation" } }] }),
      jsonResponse({ success: true, data: [{ type: "TimeOffPeriod", attributes: { id: 12345 } }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const types = await client.listTimeOffTypes({ limit: 10, offset: 0 });
    expect(types.data?.[0]?.attributes?.name).toBe("Paid vacation");

    const periods = await client.listTimeOffs({ start_date: "2017-12-01", end_date: "2017-12-31", employees: [4567] });
    expect(periods.data?.[0]?.attributes?.["id"]).toBe(12345);
    const url = new URL(mock.calls[1]?.url ?? "");
    expect(url.searchParams.get("start_date")).toBe("2017-12-01");
    expect(url.searchParams.getAll("employees")).toEqual(["4567"]);
  });

  test("creates, reads and deletes a time-off period", async () => {
    const mock = makeFetch([
      jsonResponse({ success: true, data: TIME_OFF.data }, 201),
      jsonResponse(TIME_OFF),
      jsonResponse({ success: true, data: { message: "The absence period was deleted." } }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const created = await client.createTimeOff({
      employee_id: 4567,
      time_off_type_id: 54321,
      start_date: "2017-12-27",
      end_date: "2017-12-29",
      half_day_start: false,
      half_day_end: false,
    });
    expect(created.success).toBe(true);

    const fetched = await client.getTimeOff(12345);
    expect(fetched.data?.type).toBe("TimeOffPeriod");

    const removed = await client.deleteTimeOff(12345);
    expect(removed.success).toBe(true);
    expect(new URL(mock.calls[2]?.url ?? "").pathname).toBe("/v1/company/time-offs/12345");
  });

  test("sends the bearer token header when configured", async () => {
    const mock = makeFetch([jsonResponse(ATTENDANCES)]);
    const client = createClient({ fetch: mock.fetch, token: "personio-token" });
    await client.listAttendances({ start_date: "2017-01-01", end_date: "2017-01-31" });

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer personio-token");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(ATTENDANCES)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAttendances({ start_date: "2017-01-01", end_date: "2017-01-31" });

    expect(result.success).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(ATTENDANCES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAttendances({ start_date: "2017-01-01", end_date: "2017-01-31" });

    expect(result.limit).toBe(200);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ success: false, error: { code: 404, message: "not found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getTimeOff(1)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listEmployees()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(ATTENDANCES)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listEmployees()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(ATTENDANCES)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: true" } });

    await expect(client.listEmployees()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("list_attendances handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(ATTENDANCES)]);
    const tool = listAttendancesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ start_date: "2017-01-01", end_date: "2017-01-31", limit: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(Array.isArray(result)).toBe(false);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(mock.calls.length).toBe(1);
  });

  test("get_time_off handler resolves the path parameter", async () => {
    const mock = makeFetch([jsonResponse(TIME_OFF)]);
    const tool = getTimeOffTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ id: 12345 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/company/time-offs/12345");
  });

  test("createMcpTools returns an isolated tool set bound to the given options", () => {
    const mock = makeFetch([]);
    const tools = createMcpTools({ fetch: mock.fetch });
    expect(tools.length).toBe(13);
    expect(tools).not.toBe(MCP_TOOLS);
    expect(tools.map((entry) => entry.name)).toEqual(MCP_TOOLS.map((entry) => entry.name));
  });

  test("list_attendances schema rejects a missing required date", () => {
    const parsed = ListAttendancesInput.safeParse({ start_date: "2017-01-01" });
    expect(parsed.success).toBe(false);
  });

  test("list_attendances schema rejects unknown properties", () => {
    const parsed = ListAttendancesInput.safeParse({
      start_date: "2017-01-01",
      end_date: "2017-01-31",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });

  test("create_time_off schema requires both half-day flags", () => {
    const base = {
      employee_id: 1,
      time_off_type_id: 2,
      start_date: "2017-12-27",
      end_date: "2017-12-29",
    };
    expect(CreateTimeOffInput.safeParse(base).success).toBe(false);
    expect(CreateTimeOffInput.safeParse({ ...base, half_day_start: false, half_day_end: true }).success).toBe(true);
  });
});
