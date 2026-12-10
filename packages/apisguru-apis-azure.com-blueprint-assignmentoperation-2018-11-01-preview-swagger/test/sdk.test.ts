import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BlueprintAssignmentOperationClient,
  SDK_ENDPOINTS,
  createClient,
  type AssignmentOperation,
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

const SCOPE = "/subscriptions/00000000-0000-0000-0000-000000000000";
const ASSIGNMENT = "assignSimpleBlueprint";
const OPERATION = "fb5d4dcb-7ce2-4087-ba7a-459aa74e5e0f";

const operation: AssignmentOperation = {
  id: `${SCOPE}/providers/microsoft.blueprint/blueprintAssignments/${ASSIGNMENT}/assignmentOperations/${OPERATION}`,
  name: OPERATION,
  type: "microsoft.blueprint/blueprintAssignments/operations",
  properties: {
    assignmentState: "succeed",
    blueprintVersion: "v20181101",
    timeCreated: "2018-11-13T15:19:45-08:00",
    timeFinished: "2018-11-13T15:26:02-08:00",
    timeStarted: "2018-11-13T15:21:49-08:00",
    deployments: [
      {
        action: "put",
        jobState: "succeeded",
        kind: "azureResource",
        requestUri: `${SCOPE}/providers/microsoft.deployments/deployments/48432786`,
        history: [{ error: { code: "dummy", message: "dummy" } }],
        result: { resources: [{ id: "blabla", name: "foobar", type: "foo/bar" }] },
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/assignmentOperations`,
      `GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/assignmentOperations/{assignmentOperationName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("BlueprintAssignmentOperationClient", () => {
  test("listAssignmentOperations targets the management host with api-version", async () => {
    const payload = { value: [operation], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new BlueprintAssignmentOperationClient({ fetch, token: "secret-token" });
    const result = await client.listAssignmentOperations(SCOPE, ASSIGNMENT);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `${SCOPE}/providers/Microsoft.Blueprint/blueprintAssignments/${ASSIGNMENT}/assignmentOperations`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getAssignmentOperation keeps scope multi-segment and encodes the operation name", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = createClient({ fetch });
    const result = await client.getAssignmentOperation(SCOPE, ASSIGNMENT, OPERATION);
    expect(result).toEqual(operation);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${SCOPE}/providers/Microsoft.Blueprint/blueprintAssignments/${ASSIGNMENT}/assignmentOperations/${OPERATION}`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [operation] })
    );
    const client = new BlueprintAssignmentOperationClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const listed = await client.listAssignmentOperations(SCOPE, ASSIGNMENT);
    expect(listed.value).toHaveLength(1);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new BlueprintAssignmentOperationClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.getAssignmentOperation(SCOPE, ASSIGNMENT, OPERATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new BlueprintAssignmentOperationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listAssignmentOperations("/subscriptions/../secrets", ASSIGNMENT)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new BlueprintAssignmentOperationClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAssignmentOperations(SCOPE, ASSIGNMENT)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() =>
      new BlueprintAssignmentOperationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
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

  test("assignment_operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [operation] }));
    const tools = createMcpTools(new BlueprintAssignmentOperationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assignment_operations_list");
    if (!tool) {
      throw new Error("assignment_operations_list tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, assignmentName: ASSIGNMENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [operation] }));
  });

  test("assignment_operations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new BlueprintAssignmentOperationClient({ fetch }));
    const invalid = await server.callTool("assignment_operations_get", { scope: "", assignmentName: ASSIGNMENT });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("assignment_operations_get", {
      scope: SCOPE,
      assignmentName: ASSIGNMENT,
      assignmentOperationName: OPERATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and the catalogue lists every tool", async () => {
    const server = createMcpServer(new BlueprintAssignmentOperationClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
