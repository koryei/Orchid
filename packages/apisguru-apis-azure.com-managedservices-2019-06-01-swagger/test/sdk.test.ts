import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

async function capturedError(action: () => Promise<unknown>): Promise<Error> {
  try {
    await action();
  } catch (error) {
    return error instanceof Error ? error : new Error("non-error rejection");
  }
  return new Error("no error thrown");
}

const SCOPE = "/subscriptions/sub1";
const ASSIGNMENT_ID = "484a7d5f-9729-4b87-bc9b-26610985a013";
const DEFINITION_ID = "26c128c2-fefa-4340-9bb1-8e081c90ada2";

describe("SDK endpoint manifest", () => {
  test("covers all 9 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.ManagedServices/operations");
    expect(keys).toContain(
      "PUT /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}"
    );
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.ManagedServices/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ManagedServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRegistrationAssignments forwards the expand query flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "next" }));
    const client = createClient({ fetch });
    const page = await client.listRegistrationAssignments(SCOPE, { expandRegistrationDefinition: true });
    expect(page.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub1/providers/Microsoft.ManagedServices/registrationAssignments");
    expect(url.searchParams.get("$expandRegistrationDefinition")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("getRegistrationAssignment addresses the assignment path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ASSIGNMENT_ID }));
    const client = new OrchidClient({ fetch });
    const assignment = await client.getRegistrationAssignment(SCOPE, ASSIGNMENT_ID, false);
    expect(assignment.name).toBe(ASSIGNMENT_ID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/sub1/providers/Microsoft.ManagedServices/registrationAssignments/${ASSIGNMENT_ID}`
    );
    expect(url.searchParams.get("$expandRegistrationDefinition")).toBe("false");
  });

  test("createOrUpdateRegistrationDefinition PUTs the JSON body", async () => {
    const body = {
      properties: {
        registrationDefinitionName: "DefinitionName",
        managedByTenantId: "83abe5cd-bcc3-441a-bd86-e6a75360cecc",
        authorizations: [{ principalId: "f98d86a2", roleDefinitionId: "acdd72a7" }],
      },
    };
    const { fetch, calls } = mockFetch(() => json({ name: DEFINITION_ID, ...body }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateRegistrationDefinition(SCOPE, DEFINITION_ID, body);
    expect(result.name).toBe(DEFINITION_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/sub1/providers/Microsoft.ManagedServices/registrationDefinitions/${DEFINITION_ID}`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdateRegistrationAssignment PUTs and delete methods accept 200/204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: ASSIGNMENT_ID }, 201) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateRegistrationAssignment(SCOPE, ASSIGNMENT_ID, {
      properties: {
        registrationDefinitionId: `/subscriptions/sub1/providers/Microsoft.ManagedServices/registrationDefinitions/${DEFINITION_ID}`,
      },
    });
    expect(created.name).toBe(ASSIGNMENT_ID);
    await expect(client.deleteRegistrationAssignment(SCOPE, ASSIGNMENT_ID)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    const noContent = mockFetch(() => new Response(null, { status: 204 }));
    const second = new OrchidClient({ fetch: noContent.fetch });
    await expect(second.deleteRegistrationDefinition(SCOPE, DEFINITION_ID)).resolves.toBeUndefined();
  });

  test("listRegistrationDefinitions and getRegistrationDefinition decode pages", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${DEFINITION_ID}`)
        ? json({ name: DEFINITION_ID })
        : json({ value: [{ name: DEFINITION_ID }] })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.listRegistrationDefinitions(SCOPE);
    expect(page.value?.[0]?.name).toBe(DEFINITION_ID);
    const one = await client.getRegistrationDefinition(SCOPE, DEFINITION_ID);
    expect(one.name).toBe(DEFINITION_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub1/providers/Microsoft.ManagedServices/registrationDefinitions"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await capturedError(() => client.listOperations());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    const error = await capturedError(() => client.listOperations());
    expect(error.message).toContain("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);
  });

  test("rejects malformed JSON responses", async () => {
    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    const error = await capturedError(() => broken.listOperations());
    expect(error.message).toBe("Malformed JSON response");
    expect(malformed.calls).toHaveLength(1);
  });

  test("rejects unsafe base urls and path parameters", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.ManagedServices/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getRegistrationDefinition(SCOPE, "../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => client.getRegistrationDefinition(SCOPE, "bad\r\nid")).toThrow("CRLF");
    const url = client.buildUrl("/subscriptions/sub1/providers/Microsoft.ManagedServices/operations");
    expect(url.pathname.startsWith("//")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "op" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.ManagedServices/operations");
  });

  test("registration_assignments_get validates input and forwards arguments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ASSIGNMENT_ID }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("registration_assignments_get", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("registration_assignments_get", {
      scope: SCOPE,
      registrationAssignmentId: ASSIGNMENT_ID,
      expandRegistrationDefinition: true,
    });
    expect(valid.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/sub1/providers/Microsoft.ManagedServices/registrationAssignments/${ASSIGNMENT_ID}`
    );
    expect(url.searchParams.get("$expandRegistrationDefinition")).toBe("true");
  });

  test("registration_definitions_create_or_update reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("registration_definitions_create_or_update", {
      scope: SCOPE,
      registrationDefinitionId: DEFINITION_ID,
      body: { properties: { managedByTenantId: "tenant" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("registration_assignments_delete returns ok on 204 and unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("registration_assignments_delete", {
      scope: SCOPE,
      registrationAssignmentId: ASSIGNMENT_ID,
    });
    expect(deleted).toEqual({ content: [{ type: "text", text: "ok" }] });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
