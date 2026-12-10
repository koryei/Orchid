import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationList,
  type RegistrationAssignment,
  type RegistrationDefinition,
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

const SCOPE = "subscriptions/0afefe50-734e-4610-8c82-a144aff49dea";
const ASSIGNMENT_ID = "484a7d5f-9729-4b87-bc9b-26610985a013";
const DEFINITION_ID = "26c128c2-fefa-4340-9bb1-8e081c90ada2";

const OPERATIONS: OperationList = {
  value: [
    {
      name: "Microsoft.ManagedServices/registrationDefinitions/read",
      display: {
        provider: "Microsoft Managed Services",
        resource: "Managed Services Registration Definition",
        operation: "List Managed Services Registration Definitions",
        description: "Retrieves a list of Managed Services registration definitions.",
      },
    },
  ],
};

const ASSIGNMENT: RegistrationAssignment = {
  id: `/subscriptions/sub/providers/Microsoft.ManagedServices/registrationAssignments/${ASSIGNMENT_ID}`,
  name: ASSIGNMENT_ID,
  type: "Microsoft.ManagedServices/registrationAssignments",
  properties: {
    provisioningState: "Succeeded",
    registrationDefinitionId: `/subscriptions/sub/providers/Microsoft.ManagedServices/registrationDefinitions/${DEFINITION_ID}`,
  },
};

const DEFINITION: RegistrationDefinition = {
  id: `/subscriptions/sub/providers/Microsoft.ManagedServices/registrationDefinitions/${DEFINITION_ID}`,
  name: DEFINITION_ID,
  type: "Microsoft.ManagedServices/registrationDefinitions",
  plan: { name: "addesai-plan", product: "test", publisher: "marketplace-test", version: "1.0.0" },
  properties: {
    authorizations: [
      {
        principalId: "f98d86a2-4cc4-4e9d-ad47-b3e80a1bcdfc",
        roleDefinitionId: "acdd72a7-3385-48ef-bd42-f606fba81ae7",
      },
    ],
    description: "Test",
    managedByTenantId: "83abe5cd-bcc3-441a-bd86-e6a75360cecc",
    provisioningState: "Succeeded",
    registrationDefinitionName: "DefinitionName",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ManagedServices/operations",
      "GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments",
      "DELETE /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      "GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      "PUT /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
      "GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions",
      "DELETE /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
      "GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
      "PUT /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
    ]);
    expect(new Set(keys).size).toBe(9);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ManagedServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("registrationAssignmentsList keeps scope separators and sets expand flag", async () => {
    const payload = { value: [ASSIGNMENT] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.registrationAssignmentsList({
      scope: SCOPE,
      expandRegistrationDefinition: true,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/${SCOPE}/providers/Microsoft.ManagedServices/registrationAssignments`
    );
    expect(url.searchParams.get("$expandRegistrationDefinition")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("registrationAssignmentsGet uses GET on the item path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.registrationAssignmentsGet({
      scope: SCOPE,
      registrationAssignmentId: ASSIGNMENT_ID,
    });
    expect(result).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.ManagedServices/registrationAssignments/${ASSIGNMENT_ID}`
    );
  });

  test("registrationAssignmentsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.registrationAssignmentsCreateOrUpdate(
      { scope: SCOPE, registrationAssignmentId: ASSIGNMENT_ID },
      ASSIGNMENT
    );
    expect(result).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(ASSIGNMENT);
  });

  test("registrationAssignmentsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.registrationAssignmentsDelete({
      scope: SCOPE,
      registrationAssignmentId: ASSIGNMENT_ID,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("registrationDefinitionsList and Get target the definition paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${DEFINITION_ID}`)
        ? json(DEFINITION)
        : json({ value: [DEFINITION] })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.registrationDefinitionsList({ scope: SCOPE });
    expect(list.value?.[0]?.name).toBe(DEFINITION_ID);
    const single = await client.registrationDefinitionsGet({
      scope: SCOPE,
      registrationDefinitionId: DEFINITION_ID,
    });
    expect(single).toEqual(DEFINITION);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.ManagedServices/registrationDefinitions`
    );
    expect(calls[1]?.method).toBe("GET");
  });

  test("registrationDefinitionsCreateOrUpdate and Delete hit the item path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(DEFINITION)
    );
    const client = new OrchidClient({ fetch });
    const params = { scope: SCOPE, registrationDefinitionId: DEFINITION_ID };
    const created = await client.registrationDefinitionsCreateOrUpdate(params, DEFINITION);
    expect(created).toEqual(DEFINITION);
    const deleted = await client.registrationDefinitionsDelete(params);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASSIGNMENT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.registrationAssignmentsGet({ scope: SCOPE, registrationAssignmentId: ASSIGNMENT_ID })
    ).resolves.toEqual(ASSIGNMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "ServiceUnavailable", message: "down" } }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "BadRequest", message: "bad" } }, 400)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, traversal scopes and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ManagedServices/operations")).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.registrationAssignmentsGet({ scope: SCOPE, registrationAssignmentId: "" })
    ).toThrow("Missing required path parameter");
    expect(() =>
      httpsClient.registrationDefinitionsList({ scope: "subscriptions/../secrets" })
    ).toThrow("Invalid path traversal segment");
    expect(() => httpsClient.registrationDefinitionsList({ scope: "///" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("encodes scope segments while preserving separators", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.registrationDefinitionsList({ scope: "subscriptions/a b/resourceGroups/rg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/a%20b/resourceGroups/rg/providers/Microsoft.ManagedServices/registrationDefinitions"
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(9);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain("GET /providers/Microsoft.ManagedServices/operations");
    expect(keys).toContain(
      "PUT /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("registration_assignments_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized", message: "no" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("registration_assignments_get", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("registration_assignments_get", {
      scope: SCOPE,
      registrationAssignmentId: ASSIGNMENT_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("registration_definitions_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(DEFINITION)).fetch })
    );
    const ok = await server.callTool("registration_definitions_get", {
      scope: SCOPE,
      registrationDefinitionId: DEFINITION_ID,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DEFINITION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("registration_assignments_create_or_update forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 200));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "registration_assignments_create_or_update");
    if (!tool) {
      throw new Error("registration_assignments_create_or_update tool missing");
    }
    const result = await tool.handler({
      scope: SCOPE,
      registrationAssignmentId: ASSIGNMENT_ID,
      body: {
        properties: {
          registrationDefinitionId: ASSIGNMENT.properties?.registrationDefinitionId ?? DEFINITION_ID,
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const rejected = await tool.handler({
      scope: SCOPE,
      registrationAssignmentId: ASSIGNMENT_ID,
      body: { properties: {} },
    });
    expect(rejected.isError).toBe(true);
  });

  test("registration_definitions_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "registration_definitions_delete");
    if (!tool) {
      throw new Error("registration_definitions_delete tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, registrationDefinitionId: DEFINITION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
