import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PaylocityClient,
  SDK_ENDPOINTS,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const employee = { employeeId: "1001", firstName: "Ada", lastName: "Lovelace" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(30);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("GET /v2/companies/{companyId}/employees/");
    expect(keys).toContain("PATCH /v2/companies/{companyId}/employees/{employeeId}");
    expect(keys).toContain("POST /v2/credentials/secrets");
    expect(keys).toContain(
      "POST /v2/weblinkstaging/companies/{companyId}/employees/newemployees"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PaylocityClient", () => {
  test("getEmployee hits the employee path with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(employee));
    const client = new PaylocityClient({ fetch, accessToken: "token-123" });
    const result = await client.getEmployee("12345", "1001");
    expect(result.firstName).toBe("Ada");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.paylocity.com/api/v2/companies/12345/employees/1001");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAllEmployees forwards paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ employeeId: "1001" }]));
    const client = createClient({ fetch });
    const list = await client.getAllEmployees("12345", {
      pagesize: 50,
      pagenumber: 1,
      includetotalcount: false,
    });
    expect(list).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/companies/12345/employees/");
    expect(url.searchParams.get("pagesize")).toBe("50");
    expect(url.searchParams.get("pagenumber")).toBe("1");
    expect(url.searchParams.get("includetotalcount")).toBe("false");
  });

  test("addEmployee posts the body as JSON and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ employeeId: "1002" }, 201));
    const client = new PaylocityClient({ fetch });
    const created = await client.addEmployee("12345", { firstName: "Ada" });
    expect(created.employeeId).toBe("1002");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ firstName: "Ada" });
  });

  test("updateEmployee and updateEarning resolve on empty success responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new PaylocityClient({ fetch });
    await expect(client.updateEmployee("12345", "1001", { status: "A" })).resolves.toBeUndefined();
    await expect(client.updateEarning("12345", "1001", { earningCode: "REG" })).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "PATCH /api/v2/companies/12345/employees/1001",
      "PUT /api/v2/companies/12345/employees/1001/earnings",
    ]);
  });

  test("deleteEarning and getEarningByCodeAndDate address every path segment", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("", { status: 204 }) : json({ earningCode: "REG" })
    );
    const client = new PaylocityClient({ fetch });
    await expect(client.deleteEarning("12345", "1001", "REG", "2024-01-01")).resolves.toBeUndefined();
    const earning = await client.getEarningByCodeAndDate("12345", "1001", "REG", "2024-01-01");
    expect(earning.earningCode).toBe("REG");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "DELETE /api/v2/companies/12345/employees/1001/earnings/REG/2024-01-01",
      "GET /api/v2/companies/12345/employees/1001/earnings/REG/2024-01-01",
    ]);
  });

  test("paystatement endpoints pass codegroup and paging", async () => {
    const { fetch, calls } = mockFetch(() => json([{ transactionNumber: 1 }]));
    const client = new PaylocityClient({ fetch });
    await client.getPaystatementDetails("12345", "1001", "2024", { codegroup: "REG", pagesize: 10 });
    await client.getPaystatementSummaryByCheckDate("12345", "1001", "2024", "2024-01-15", {
      pagenumber: 2,
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/api/v2/companies/12345/employees/1001/paystatement/details/2024");
    expect(first.searchParams.get("codegroup")).toBe("REG");
    expect(first.searchParams.get("pagesize")).toBe("10");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(
      "/api/v2/companies/12345/employees/1001/paystatement/summary/2024/2024-01-15"
    );
    expect(second.searchParams.get("pagenumber")).toBe("2");
  });

  test("getCompanyCodes and getCustomFields encode path segments", async () => {
    const { fetch, calls } = mockFetch(() => json([{ code: "1", description: "HQ" }]));
    const client = new PaylocityClient({ fetch });
    await client.getCompanyCodes("12345", "costcenter1");
    await client.getCustomFields("12345", "PayrollAndHR");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v2/companies/12345/codes/costcenter1",
      "/api/v2/companies/12345/customfields/PayrollAndHR",
    ]);
  });

  test("addClientSecret posts the code body", async () => {
    const { fetch, calls } = mockFetch(() => json([{ clientSecret: "s3cr3t" }]));
    const client = new PaylocityClient({ fetch });
    const result = await client.addClientSecret({ code: "abc" });
    expect(result[0]?.clientSecret).toBe("s3cr3t");
    expect(calls[0]?.url).toBe("https://api.paylocity.com/api/v2/credentials/secrets");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ code: "abc" });
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new PaylocityClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getEmployee("12345", "../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getEmployee("12345", "a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v2/companies/{companyId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new PaylocityClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new PaylocityClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v2/x").toString()).toBe("https://example.test/api/v2/x");
    expect(client.buildUrl("/v2/x", {}, { a: "1", b: undefined, c: "" }).toString()).toBe(
      "https://example.test/api/v2/x?a=1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new PaylocityClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEarnings("12345", "1001")).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new PaylocityClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEmployee("12345", "1001").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new PaylocityClient({ fetch, maxRetries: 3 });
    await expect(client.getEmployee("12345", "nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PaylocityClient({ fetch, maxRetries: 0 });
    await expect(client.getLocalTaxes("12345", "1001")).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new PaylocityClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getSensitiveData("12345", "1001", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new PaylocityClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getDirectDeposit("12345", "1001")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("get_employee handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(employee));
    const tools = createMcpTools(new PaylocityClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_employee");
    if (!tool) {
      throw new Error("get_employee tool missing");
    }
    const result = await tool.handler({ companyId: "12345", employeeId: "1001" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").firstName).toBe("Ada");
  });

  test("get_paystatement_details validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new PaylocityClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_paystatement_details", {
      companyId: "12345",
      employeeId: "1001",
      year: "24",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_paystatement_details", {
      companyId: "12345",
      employeeId: "1001",
      year: "2024",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_earning and delete_local_tax handlers run end to end", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new PaylocityClient({ fetch }));
    const updated = await server.callTool("update_earning", {
      companyId: "12345",
      employeeId: "1001",
      body: { earningCode: "REG" },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("delete_local_tax", {
      companyId: "12345",
      employeeId: "1001",
      taxCode: "PA",
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "PUT /api/v2/companies/12345/employees/1001/earnings",
      "DELETE /api/v2/companies/12345/employees/1001/localTaxes/PA",
    ]);
  });

  test("add_client_secret requires the code field", async () => {
    const { fetch, calls } = mockFetch(() => json([{ clientSecret: "s" }]));
    const server = createMcpServer(new PaylocityClient({ fetch }));
    const missing = await server.callTool("add_client_secret", { body: {} });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("add_client_secret", { body: { code: "abc" } });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new PaylocityClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-paylocity.com-2-openapi");
    expect(server.version).toBe("2");
  });
});
