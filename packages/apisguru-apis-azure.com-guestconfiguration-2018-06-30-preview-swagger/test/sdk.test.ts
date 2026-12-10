import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { GuestConfigurationApiError, GuestConfigurationClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): GuestConfigurationClient {
  return new GuestConfigurationClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const BASE = "https://management.azure.com";
const VM_PREFIX =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/virtualMachines/vm-1/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments";

describe("GuestConfigurationClient", () => {
  test("listOperations issues an authenticated GET with the api-version query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "read" }] }));
    const client = makeClient(fetch);
    const result = await client.listOperations();
    expect(result.value).toEqual([{ name: "read" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `${BASE}/providers/Microsoft.GuestConfiguration/operations?api-version=2018-06-30-preview`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listAssignments interpolates every path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    const result = await client.listAssignments("sub-1", "rg-1", "vm-1");
    expect(result.value).toEqual([]);
    expect(calls[0]?.url).toBe(`${BASE}${VM_PREFIX}?api-version=2018-06-30-preview`);
  });

  test("getAssignment returns the assignment payload", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "SecureProtocol", properties: { complianceStatus: "Compliant" } })
    );
    const client = makeClient(fetch);
    const assignment = await client.getAssignment("sub-1", "rg-1", "vm-1", "SecureProtocol");
    expect(assignment.name).toBe("SecureProtocol");
    expect(assignment.properties?.complianceStatus).toBe("Compliant");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}${VM_PREFIX}/SecureProtocol?api-version=2018-06-30-preview`);
  });

  test("createOrUpdateAssignment sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "SecureProtocol" }));
    const client = makeClient(fetch);
    const body = { location: "westcentralus", properties: { context: "Azure policy A" } };
    const created = await client.createOrUpdateAssignment("sub-1", "rg-1", "vm-1", "SecureProtocol", body);
    expect(created.name).toBe("SecureProtocol");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("deleteAssignment tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteAssignment("sub-1", "rg-1", "vm-1", "SecureProtocol")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}${VM_PREFIX}/SecureProtocol?api-version=2018-06-30-preview`);
  });

  test("listReports hits the reports collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "report-1" }] }));
    const client = makeClient(fetch);
    const reports = await client.listReports("sub-1", "rg-1", "vm-1", "AuditSecureProtocol");
    expect(reports.value).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}${VM_PREFIX}/AuditSecureProtocol/reports?api-version=2018-06-30-preview`);
  });

  test("getReport interpolates the reportId", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "7367cbb8" }));
    const client = makeClient(fetch);
    const report = await client.getReport("sub-1", "rg-1", "vm-1", "AuditSecureProtocol", "7367cbb8");
    expect(report.name).toBe("7367cbb8");
    expect(calls[0]?.url).toBe(
      `${BASE}${VM_PREFIX}/AuditSecureProtocol/reports/7367cbb8?api-version=2018-06-30-preview`
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listOperations();
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.listOperations();
    expect(calls).toHaveLength(2);
  });

  test("surfaces a GuestConfigurationApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Assignment not found" }));
    const client = makeClient(fetch);
    const err = await client.getAssignment("sub-1", "rg-1", "vm-1", "missing").catch((caught: unknown) => caught);
    expect(err instanceof GuestConfigurationApiError).toBe(true);
    const apiError = err as GuestConfigurationApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Assignment not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let counter = 0;
    const client = new GuestConfigurationClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listOperations();
    await client.listOperations();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      await new Promise((resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        }
        setTimeout(resolve, 500);
      });
      return jsonResponse(200, { value: [] });
    }) as typeof globalThis.fetch;
    const client = new GuestConfigurationClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5 });
    await expect(client.listOperations()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      BASE,
      "/subscriptions/{subscriptionId}/items",
      { subscriptionId: "sub 1" },
      { "api-version": "2018-06-30-preview", skip: undefined }
    );
    expect(url).toBe(`${BASE}/subscriptions/sub%201/items?api-version=2018-06-30-preview`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(BASE, "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/providers")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl(BASE, "/subscriptions/{subscriptionId}/items")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl(BASE, "/providers", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("operations_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "read" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("operations_list", {}, client);
    expect(result).toEqual({ value: [{ name: "read" }] });
    expect(calls[0]?.url).toBe(
      `${BASE}/providers/Microsoft.GuestConfiguration/operations?api-version=2018-06-30-preview`
    );
  });

  test("guest_configuration_assignments_create_or_update validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "SecureProtocol" }));
    const client = makeClient(fetch);
    const body = { location: "westcentralus", properties: { context: "Azure policy A" } };
    const result = await callMcpTool(
      "guest_configuration_assignments_create_or_update",
      {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        vmName: "vm-1",
        guestConfigurationAssignmentName: "SecureProtocol",
        body,
      },
      client
    );
    expect(result).toEqual({ name: "SecureProtocol" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("guest_configuration_assignment_reports_get interpolates reportId", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "report-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "guest_configuration_assignment_reports_get",
      {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        vmName: "vm-1",
        guestConfigurationAssignmentName: "AuditSecureProtocol",
        reportId: "report-1",
      },
      client
    );
    expect(result).toEqual({ name: "report-1" });
    expect(calls[0]?.url).toBe(
      `${BASE}${VM_PREFIX}/AuditSecureProtocol/reports/report-1?api-version=2018-06-30-preview`
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("guest_configuration_assignments_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", vmName: "vm" }).success).toBe(
      true
    );
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", vmName: "vm", extra: true }).success
    ).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join("packages", "apisguru-apis-azure.com-guestconfiguration-2018-06-30-preview-swagger", "test")
      )
    ).toBe(true);
  });
});
