import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Assignment,
  type AssignmentList,
  type FetchLike,
  type WhoIsBlueprintContract,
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

const SCOPE = "/subscriptions/00000000-0000-0000-0000-000000000000";

const ASSIGNMENT: Assignment = {
  id: `${SCOPE}/providers/Microsoft.Blueprint/blueprintAssignments/assignSimpleBlueprint`,
  name: "assignSimpleBlueprint",
  type: "Microsoft.Blueprint/Assignment",
  location: "eastus",
  identity: { principalId: "p", tenantId: "t", type: "SystemAssigned" },
  properties: {
    blueprintId:
      "/providers/Microsoft.Management/managementGroups/ContosoOnlineGroup/providers/Microsoft.Blueprint/blueprints/simpleBlueprint",
    description: "enforce pre-defined simpleBlueprint to this subscription.",
    parameters: {
      costCenter: { value: "Contoso/Online/Shopping/Production" },
      owners: { value: ["johnDoe@contoso.com"] },
      secret: { reference: { keyVault: { id: "/subscriptions/s/vaults/kv" }, secretName: "s" } },
    },
    provisioningState: "succeeded",
    resourceGroups: { storageRG: { location: "eastus", name: "defaultRG" } },
    status: { managedResources: ["rg1"], lastModified: "2020-01-01T00:00:00Z" },
  },
};

const ASSIGNMENT_LIST: AssignmentList = { value: [ASSIGNMENT], nextLink: "https://next" };
const WHO_IS_BLUEPRINT: WhoIsBlueprintContract = { objectId: "00000000-1111-0000-1111-000000000000" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments",
      "DELETE /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
      "GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
      "PUT /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
      "POST /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/WhoIsBlueprint",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("assignmentsList keeps scope slashes and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.assignmentsList({ scope: SCOPE });
    expect(result).toEqual(ASSIGNMENT_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/00000000-0000-0000-0000-000000000000/providers/Microsoft.Blueprint/blueprintAssignments"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("assignmentsGet encodes the assignment name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.assignmentsGet({ scope: SCOPE, assignmentName: "assign one" });
    expect(result).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/blueprintAssignments/assign%20one")).toBe(true);
  });

  test("assignmentsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.assignmentsCreateOrUpdate({
      scope: SCOPE,
      assignmentName: "assignSimpleBlueprint",
      body: ASSIGNMENT,
    });
    expect(result.name).toBe("assignSimpleBlueprint");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ASSIGNMENT);
  });

  test("assignmentsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.assignmentsDelete({ scope: SCOPE, assignmentName: "a" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("assignmentsWhoIsBlueprint posts to the WhoIsBlueprint action", async () => {
    const { fetch, calls } = mockFetch(() => json(WHO_IS_BLUEPRINT));
    const client = new OrchidClient({ fetch });
    const result = await client.assignmentsWhoIsBlueprint({ scope: SCOPE, assignmentName: "a" });
    expect(result).toEqual(WHO_IS_BLUEPRINT);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/blueprintAssignments/a/WhoIsBlueprint")).toBe(
      true
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASSIGNMENT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.assignmentsGet({ scope: SCOPE, assignmentName: "a" })
    ).resolves.toEqual(ASSIGNMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.assignmentsList({ scope: SCOPE }).catch((err: unknown) => err);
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
    await expect(client.assignmentsList({ scope: SCOPE })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.assignmentsList({ scope: SCOPE })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing or hostile path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Blueprint/blueprintAssignments")).toThrow(
      "Unsupported protocol"
    );
    const http = new OrchidClient();
    expect(() => http.assignmentsList({ scope: "" })).toThrow("Missing required path parameter");
    expect(() => http.assignmentsList({ scope: "/subscriptions/..%2f.." })).toThrow("Invalid scope segment");
    expect(() => http.assignmentsGet({ scope: SCOPE, assignmentName: "" })).toThrow(
      "Missing required path parameter"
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
    await expect(client.assignmentsList({ scope: SCOPE }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain("GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments");
    expect(keys).toContain(
      "POST /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/WhoIsBlueprint"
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
    const result = await tool.handler({ scope: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASSIGNMENT_LIST));
  });

  test("assignments_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assignments_get", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("assignments_get", { scope: SCOPE, assignmentName: "a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("assignments_create_or_update validates the request body schema", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assignments_create_or_update", {
      scope: SCOPE,
      assignmentName: "a",
      body: { location: "eastus" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("assignments_create_or_update", {
      scope: SCOPE,
      assignmentName: "a",
      body: ASSIGNMENT,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("assignments_delete returns null for an empty body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("assignments_delete", { scope: SCOPE, assignmentName: "a" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("assignments_who_is_blueprint serializes the service principal objectId", async () => {
    const { fetch } = mockFetch(() => json(WHO_IS_BLUEPRINT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assignments_who_is_blueprint");
    if (!tool) {
      throw new Error("assignments_who_is_blueprint tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, assignmentName: "a" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WHO_IS_BLUEPRINT));
  });
});
