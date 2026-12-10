import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Assignment,
  type AssignmentList,
  type FetchLike,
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

const ASSIGNMENT: Assignment = {
  id: "/subscriptions/sub/providers/Microsoft.Blueprint/blueprintAssignments/assignSimpleBlueprint",
  location: "eastus",
  name: "assignSimpleBlueprint",
  type: "Microsoft.Blueprint/Assignment",
  identity: {
    principalId: "00000000-0000-0000-0000-000000000000",
    tenantId: "00000000-0000-0000-0000-000000000000",
    type: "SystemAssigned",
  },
  properties: {
    blueprintId:
      "/providers/Microsoft.Management/managementGroups/ContosoOnlineGroup/providers/Microsoft.Blueprint/blueprints/simpleBlueprint",
    description: "enforce pre-defined simpleBlueprint to this subscription.",
    parameters: { costCenter: { value: "Contoso/Online/Shopping/Production" } },
    provisioningState: "creating",
    resourceGroups: { storageRG: { location: "eastus", name: "defaultRG" } },
  },
};

const ASSIGNMENT_LIST: AssignmentList = { value: [ASSIGNMENT], nextLink: "https://next" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("assignmentsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.assignmentsList({ subscriptionId: "sub" });
    expect(result).toEqual(ASSIGNMENT_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Blueprint/blueprintAssignments");
    expect(url.searchParams.get("api-version")).toBe("2017-11-11-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("assignmentsGet interpolates and encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.assignmentsGet({
      subscriptionId: "sub id",
      assignmentName: "assign/one",
      apiVersion: "2017-11-11-preview",
    });
    expect(result).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Blueprint/blueprintAssignments/assign%2Fone"
    );
  });

  test("assignmentsCreateOrUpdate issues PUT with a JSON body", async () => {
    const created: Assignment = {
      ...ASSIGNMENT,
      properties: { ...ASSIGNMENT.properties, provisioningState: "succeeded" },
    };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.assignmentsCreateOrUpdate({
      subscriptionId: "sub",
      assignmentName: "assignSimpleBlueprint",
      body: ASSIGNMENT,
    });
    expect(result.properties.provisioningState).toBe("succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(ASSIGNMENT));
  });

  test("assignmentsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.assignmentsDelete({ subscriptionId: "sub", assignmentName: "a" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("assignmentsDelete returns the assignment body on 202", async () => {
    const { fetch } = mockFetch(() => json(ASSIGNMENT, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.assignmentsDelete({ subscriptionId: "sub", assignmentName: "a" });
    expect(result?.name).toBe("assignSimpleBlueprint");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASSIGNMENT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.assignmentsGet({ subscriptionId: "sub", assignmentName: "a" })
    ).resolves.toEqual(ASSIGNMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .assignmentsList({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.assignmentsList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.assignmentsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Blueprint/blueprintAssignments")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.assignmentsGet({ subscriptionId: "", assignmentName: "a" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.assignmentsGet({ subscriptionId: "s", assignmentName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(ASSIGNMENT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.assignmentsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.assignmentsList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("assignments_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ASSIGNMENT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assignments_list");
    if (!tool) {
      throw new Error("assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASSIGNMENT_LIST));
  });

  test("assignments_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assignments_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("assignments_get", {
      subscriptionId: "s",
      assignmentName: "a",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("assignments_create_or_update sends the body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("assignments_create_or_update", {
      subscriptionId: "sub",
      assignmentName: "assignSimpleBlueprint",
      body: {
        location: "eastus",
        identity: { type: "SystemAssigned" },
        properties: {
          parameters: { costCenter: { value: "Contoso" } },
          resourceGroups: { storageRG: { location: "eastus", name: "defaultRG" } },
        },
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").location).toBe("eastus");
  });

  test("assignments_delete handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("assignments_delete", {
      subscriptionId: "sub",
      assignmentName: "a",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
