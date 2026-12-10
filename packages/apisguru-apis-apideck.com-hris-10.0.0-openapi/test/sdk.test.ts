import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers all 25 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain("GET /hris/employees");
    expect(keys).toContain("DELETE /hris/time-off-requests/{id}");
    expect(keys).toContain("GET /hris/payrolls/employees/{employee_id}/payrolls/{payroll_id}");
  });
});

describe("OrchidClient", () => {
  test("companiesAll sends paging, filters and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
      serviceId: "bamboohr",
    });
    const result = await client.companiesAll({ limit: 5, cursor: "abc", filter: { status: "active" } });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/hris/companies");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("filter[status]")).toBe("active");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("bamboohr");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("employeesOne interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "emp/1" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const employee = await client.employeesOne({ id: "emp/1", fields: "id,first_name" });
    expect(employee.data).toEqual({ id: "emp/1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/hris/employees/emp%2F1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("fields")).toBe("id,first_name");
  });

  test("mutations send JSON bodies with the right verbs and nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "123" } }, 201));
    const client = new OrchidClient({ fetch });
    await client.employeesAdd({ body: { first_name: "Elon" } });
    await client.departmentsUpdate({ id: "d1", body: { name: "R&D" } });
    await client.timeOffRequestsDelete({ id: "t1" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /hris/employees",
      "PATCH /hris/departments/d1",
      "DELETE /hris/time-off-requests/t1",
    ]);
    expect(calls[0]?.body).toBe(JSON.stringify({ first_name: "Elon" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[2]?.body).toBeNull();
  });

  test("payroll and schedule lookups use path ids and deep-object filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.payrollsOne({ payrollId: "p1" });
    await client.employeePayrollsAll({ employeeId: "e1", filter: { start_date: "2022-04-08" } });
    await client.employeePayrollsOne({ employeeId: "e1", payrollId: "p1" });
    await client.employeeSchedulesAll({ employeeId: "e1" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/hris/payrolls/p1",
      "/hris/payrolls/employees/e1",
      "/hris/payrolls/employees/e1/payrolls/p1",
      "/hris/schedules/employees/e1",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("filter[start_date]")).toBe("2022-04-08");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.payrollsAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.departmentsOne({ id: "d1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.companiesOne({ id: "c1" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.employeesAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, non-HTTP base URLs and CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/hris/employees/{id}")).toThrow("Missing path parameter: id");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrchidClient({
      fetch: async () => json({}),
      headers: { "x-test": "value\r\nInjected: 1" },
    });
    await expect(injected.companiesAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(25);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const operationIds = MCP_TOOLS.map((tool) => tool.operationId);
    expect(operationIds).toContain("companiesAll");
    expect(operationIds).toContain("employeeSchedulesAll");
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(25);
  });

  test("employees_one handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { id: "e1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "employees_one");
    if (!tool) {
      throw new Error("employees_one tool missing");
    }
    const result = await tool.handler({ id: "e1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "e1" } }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("employees_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("companies_one", { id: "c1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
    expect(server.name).toBe("apisguru-apis-apideck.com-hris-10.0.0-openapi");
    expect(server.version).toBe("10.0.0");
  });
});
