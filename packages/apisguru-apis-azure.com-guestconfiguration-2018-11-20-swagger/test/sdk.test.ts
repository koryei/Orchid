import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GuestConfigurationAssignment,
  type GuestConfigurationAssignmentReportList,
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

const SUB = "mySubscriptionId";
const RG = "myResourceGroupName";
const VM = "myVMName";
const ASSIGNMENT = "SecureProtocol";
const REPORT_ID = "7367cbb8-ae99-47d0-a33b-a283564d2cb1";

const ASSIGNMENT_BODY: GuestConfigurationAssignment = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/virtualMachines/${VM}`,
  location: "centraluseuap",
  name: ASSIGNMENT,
  properties: {
    complianceStatus: "Compliant",
    guestConfiguration: { name: ASSIGNMENT, version: "1.0.0.3" },
    provisioningState: "Succeeded",
  },
};

const REPORT_LIST: GuestConfigurationAssignmentReportList = {
  value: [
    {
      id: `reports/${REPORT_ID}`,
      name: REPORT_ID,
      properties: { complianceStatus: "Compliant", reportId: REPORT_ID },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.GuestConfiguration/operations",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports/{reportId}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = {
      value: [{ name: "Microsoft.GuestConfiguration/guestConfigurationAssignments/read" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.GuestConfiguration/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-11-20");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("guestConfigurationAssignmentsList interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ASSIGNMENT_BODY] }));
    const client = createClient({ fetch });
    const result = await client.guestConfigurationAssignmentsList({
      subscriptionId: "sub id",
      resourceGroupName: RG,
      vmName: VM,
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/sub%20id/resourceGroups/${RG}/providers/Microsoft.Compute/virtualMachines/${VM}` +
        "/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-11-20");
  });

  test("guestConfigurationAssignmentsGet uses GET on the assignment path with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT_BODY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.guestConfigurationAssignmentsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      vmName: VM,
      guestConfigurationAssignmentName: ASSIGNMENT,
    });
    expect(result).toEqual(ASSIGNMENT_BODY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/virtualMachines/${VM}` +
        `/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/${ASSIGNMENT}`
    );
  });

  test("guestConfigurationAssignmentsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT_BODY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.guestConfigurationAssignmentsCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      vmName: VM,
      guestConfigurationAssignmentName: ASSIGNMENT,
      body: ASSIGNMENT_BODY,
    });
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ASSIGNMENT_BODY);
  });

  test("guestConfigurationAssignmentsDelete issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.guestConfigurationAssignmentsDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      vmName: VM,
      guestConfigurationAssignmentName: ASSIGNMENT,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("reports list and get build the report paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reports") ? json(REPORT_LIST) : json(REPORT_LIST.value?.[0] ?? {})
    );
    const client = new OrchidClient({ fetch });
    const list = await client.guestConfigurationAssignmentReportsList({
      subscriptionId: SUB,
      resourceGroupName: RG,
      vmName: VM,
      guestConfigurationAssignmentName: ASSIGNMENT,
    });
    expect(list).toEqual(REPORT_LIST);
    const single = await client.guestConfigurationAssignmentReportsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      vmName: VM,
      guestConfigurationAssignmentName: ASSIGNMENT,
      reportId: REPORT_ID,
    });
    expect(single.name).toBe(REPORT_ID);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/reports/${REPORT_ID}`)).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASSIGNMENT_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.guestConfigurationAssignmentsGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        vmName: VM,
        guestConfigurationAssignmentName: ASSIGNMENT,
      })
    ).resolves.toEqual(ASSIGNMENT_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.GuestConfiguration/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.guestConfigurationAssignmentsList({ subscriptionId: "", resourceGroupName: RG, vmName: VM })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
    expect(keys).toContain("GET /providers/Microsoft.GuestConfiguration/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports/{reportId}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.GuestConfiguration/register/action" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("guest_configuration_assignments_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("guest_configuration_assignments_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("guest_configuration_assignments_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      vmName: VM,
      guestConfigurationAssignmentName: ASSIGNMENT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT_BODY, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("guest_configuration_assignments_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      vmName: VM,
      guestConfigurationAssignmentName: ASSIGNMENT,
      body: ASSIGNMENT_BODY,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ASSIGNMENT_BODY));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("delete and reports handlers serialize their results", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reports") ? json(REPORT_LIST) : new Response(null, { status: 200 })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const del = tools.find((entry) => entry.name === "guest_configuration_assignments_delete");
    const reports = tools.find((entry) => entry.name === "guest_configuration_assignment_reports_list");
    if (!del || !reports) {
      throw new Error("delete or reports tool missing");
    }
    const base = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      vmName: VM,
      guestConfigurationAssignmentName: ASSIGNMENT,
    };
    const deleted = await del.handler(base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const listed = await reports.handler(base);
    expect(listed.content[0]?.text).toBe(JSON.stringify(REPORT_LIST));
  });
});
