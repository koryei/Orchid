import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GuestConfigurationClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GuestConfigurationAssignment,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SCOPE = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "myResourceGroupName",
  vmName: "myVMName",
  guestConfigurationAssignmentName: "SecureProtocol",
};
const ASSIGNMENT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}" +
  "/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}";
const ASSIGNMENT_PATH =
  `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}` +
  `/providers/Microsoft.Compute/virtualMachines/${SCOPE.vmName}` +
  `/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/${SCOPE.guestConfigurationAssignmentName}`;
const REPORT_ID = "5f81272b-c712-4a48-8970-f6f0bcf38441";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.GuestConfiguration/operations",
      `GET ${ASSIGNMENT_TEMPLATE}`,
      `PUT ${ASSIGNMENT_TEMPLATE}`,
      `GET ${ASSIGNMENT_TEMPLATE}/reports`,
      `GET ${ASSIGNMENT_TEMPLATE}/reports/{reportId}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("GuestConfigurationClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.GuestConfiguration/guestConfigurationAssignments/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new GuestConfigurationClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.GuestConfiguration/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-01-20-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getAssignment expands every path parameter and encodes them", async () => {
    const assignment = { name: "SecureProtocol", location: "westcentralus" };
    const { fetch, calls } = mockFetch(() => json(assignment));
    const client = createClient({ fetch });
    const result = await client.getAssignment(SCOPE);
    expect(result).toEqual(assignment);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ASSIGNMENT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-01-20-preview");
  });

  test("createOrUpdateAssignment sends a JSON body with PUT", async () => {
    const body: GuestConfigurationAssignment = { location: "westcentralus", name: "SecureProtocol" };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = new GuestConfigurationClient({ fetch });
    const created = await client.createOrUpdateAssignment(SCOPE, body);
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listReports and getReport hit the nested report paths", async () => {
    const report = { reportId: REPORT_ID, status: "Compliant", type: "Consistency" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [report] }) : json(report)
    );
    const client = new GuestConfigurationClient({ fetch });
    const list = await client.listReports(SCOPE);
    expect(list.value).toEqual([report]);
    const single = await client.getReport({ ...SCOPE, reportId: REPORT_ID });
    expect(single).toEqual(report);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ASSIGNMENT_PATH}/reports`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ASSIGNMENT_PATH}/reports/${REPORT_ID}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new GuestConfigurationClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listReports(SCOPE)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new GuestConfigurationClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getAssignment(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new GuestConfigurationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getAssignment({ ...SCOPE, guestConfigurationAssignmentName: ".." })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new GuestConfigurationClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new GuestConfigurationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new GuestConfigurationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("reports_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new GuestConfigurationClient({ fetch }));
    const invalid = await server.callTool("guest_configuration_assignment_reports_get", {
      ...SCOPE,
      reportId: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("guest_configuration_assignment_reports_get", {
      ...SCOPE,
      reportId: REPORT_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "SecureProtocol" }));
    const server = createMcpServer(new GuestConfigurationClient({ fetch }));
    const result = await server.callTool("guest_configuration_assignments_create_or_update", {
      ...SCOPE,
      body: { properties: { guestConfiguration: { name: "SecureProtocol", kind: "DSC" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { guestConfiguration: { name: "SecureProtocol", kind: "DSC" } },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
