import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  XeroPayrollAuClient,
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

const employeeEnvelope = {
  Id: "b22392ec-a288-4258-ba55-87921d0ed63f",
  Status: "OK",
  ProviderName: "java-sdk-oauth2-dev-02",
  DateTimeUTC: "/Date(1573621523465)/",
  Employees: [
    {
      EmployeeID: "b34e89ff-770d-4099-b7e5-f968767118bc",
      FirstName: "Jack",
      LastName: "Sparrow",
      Status: "ACTIVE",
      Email: "jack.sparrow@xero.com",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers all 29 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(29);
    expect(keys).toContain("GET /Employees");
    expect(keys).toContain("POST /Employees/{EmployeeID}");
    expect(keys).toContain("GET /Payslip/{PayslipID}");
    expect(keys).toContain("POST /Timesheets/{TimesheetID}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("XeroPayrollAuClient", () => {
  test("getEmployees sends tenant header and query filters", async () => {
    const { fetch, calls } = mockFetch(() => json(employeeEnvelope));
    const client = new XeroPayrollAuClient({ fetch });
    const result = await client.getEmployees({
      tenantId: "tenant-1",
      where: 'Status=="ACTIVE"',
      order: "EmailAddress DESC",
      page: 2,
      ifModifiedSince: "2024-01-01T00:00:00Z",
    });
    expect(result.Employees?.[0]?.FirstName).toBe("Jack");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.xero.com");
    expect(url.pathname).toBe("/payroll.xro/1.0/Employees");
    expect(url.searchParams.get("where")).toBe('Status=="ACTIVE"');
    expect(url.searchParams.get("order")).toBe("EmailAddress DESC");
    expect(url.searchParams.get("page")).toBe("2");
    expect(calls[0]?.headers.get("Xero-Tenant-Id")).toBe("tenant-1");
    expect(calls[0]?.headers.get("If-Modified-Since")).toBe("2024-01-01T00:00:00Z");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createEmployee posts a JSON array body", async () => {
    const { fetch, calls } = mockFetch(() => json(employeeEnvelope));
    const client = createClient({ fetch });
    await client.createEmployee([{ FirstName: "Albus", LastName: "Dumbledore" }]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual([
      { FirstName: "Albus", LastName: "Dumbledore" },
    ]);
  });

  test("path parameters are encoded into every single-object route", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: "OK" }));
    const client = new XeroPayrollAuClient({ fetch });
    const guid = "4ff1e5cc-9835-40d5-bb18-09fdb118db9c";
    await client.getEmployee(guid);
    await client.getLeaveApplication(guid);
    await client.getPayRun(guid);
    await client.getPayrollCalendar(guid);
    await client.getPayslip(guid);
    await client.getSuperfund(guid);
    await client.getTimesheet(guid);
    const paths = calls.map((call) => new URL(call.url).pathname.replace("/payroll.xro/1.0", ""));
    expect(paths).toEqual([
      `/Employees/${guid}`,
      `/LeaveApplications/${guid}`,
      `/PayRuns/${guid}`,
      `/PayrollCalendars/${guid}`,
      `/Payslip/${guid}`,
      `/Superfunds/${guid}`,
      `/Timesheets/${guid}`,
    ]);
  });

  test("getSuperfundProducts forwards ABN and USI filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ SuperFundProducts: [] }));
    const client = new XeroPayrollAuClient({ fetch });
    await client.getSuperfundProducts({ ABN: "40022701955", USI: "OSF0001AU" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/payroll.xro/1.0/SuperfundProducts");
    expect(url.searchParams.get("ABN")).toBe("40022701955");
    expect(url.searchParams.get("USI")).toBe("OSF0001AU");
  });

  test("getSettings and updatePayslip hit their documented routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: "OK" }));
    const client = new XeroPayrollAuClient({ fetch });
    await client.getSettings();
    await client.updatePayslip("c81e8bcc-56b0-4740-b46b-767753a6ee45", {
      DeductionLines: [{ DeductionTypeID: "727af5e8-b347-4ae7-85fc-9b82266d0aec" }],
    });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /payroll.xro/1.0/Settings",
      "POST /payroll.xro/1.0/Payslip/c81e8bcc-56b0-4740-b46b-767753a6ee45",
    ]);
  });

  test("rejects path traversal, unsupported protocols and foreign origins", async () => {
    const client = new XeroPayrollAuClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getEmployee("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getTimesheet("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/Employees/{EmployeeID}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => new XeroPayrollAuClient({ baseUrl: "ftp://example.test" }).buildUrl("/Settings")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new XeroPayrollAuClient({ baseUrl: "https://example.test/payroll.xro/1.0/" }).buildUrl("/Settings")
        .toString()
    ).toBe("https://example.test/payroll.xro/1.0/Settings");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Status: "OK" })
    );
    const client = new XeroPayrollAuClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSettings()).resolves.toEqual({ Status: "OK" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ErrorNumber: 16, Type: "QueryParseException", Message: "bad where" }, 400)
    );
    const client = new XeroPayrollAuClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getEmployees().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({
        ErrorNumber: 16,
        Type: "QueryParseException",
        Message: "bad where",
      });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new XeroPayrollAuClient({ fetch, maxRetries: 0 });
    await expect(client.getPayItems()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and forwards caller aborts", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new XeroPayrollAuClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getSuperfunds({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
    const injected = new XeroPayrollAuClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getSuperfunds()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_employees handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(employeeEnvelope));
    const tools = createMcpTools(new XeroPayrollAuClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_employees");
    if (!tool) {
      throw new Error("get_employees tool missing");
    }
    const result = await tool.handler({ page: 1 });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.Employees[0].EmployeeID).toBe("b34e89ff-770d-4099-b7e5-f968767118bc");
  });

  test("update_timesheet validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new XeroPayrollAuClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("update_timesheet", { id: "abc" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("update_timesheet", { id: "../secret", body: {} });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("update_timesheet", { id: "abc-123", body: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools error out while listTools covers every endpoint", async () => {
    const server = createMcpServer(
      new XeroPayrollAuClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-xero.com-xero-payroll-au-2.9.4-openapi");
    expect(server.version).toBe("2.9.4");
  });
});
