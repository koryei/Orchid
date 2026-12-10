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

const SCOPE = "/subscriptions/00000000-0000-0000-0000-000000000000";
const DEFINITION_ID = "26c128c2-fefa-4340-9bb1-6e081c90ada2";
const ASSIGNMENT_ID = "484a7d5f-9729-4b87-bc9b-26610985a013";

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.ManagedServices/operations");
    expect(keys).toContain(
      "PUT /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}"
    );
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.ManagedServices/registrationDefinitions/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ManagedServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listMarketplaceRegistrationDefinitions forwards scope and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listMarketplaceRegistrationDefinitions({ scope: SCOPE, filter: "planIdentifier eq 'a.b.c.d'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SCOPE}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions`);
    expect(url.searchParams.get("$filter")).toBe("planIdentifier eq 'a.b.c.d'");
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
  });

  test("getMarketplaceRegistrationDefinition encodes the marketplace identifier", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEFINITION_ID }));
    const client = new OrchidClient({ fetch, scope: SCOPE });
    const result = await client.getMarketplaceRegistrationDefinition("publisher.product.plan.1.0.0");
    expect(result.name).toBe(DEFINITION_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SCOPE}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions/publisher.product.plan.1.0.0`
    );
  });

  test("listRegistrationAssignments forwards $expandRegistrationDefinition", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listRegistrationAssignments({ scope: SCOPE, expandRegistrationDefinition: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SCOPE}/providers/Microsoft.ManagedServices/registrationAssignments`);
    expect(url.searchParams.get("$expandRegistrationDefinition")).toBe("true");
  });

  test("registration assignment CRUD hits the resource scoped path", async () => {
    const body = { properties: { registrationDefinitionId: `/providers/x/${DEFINITION_ID}` } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: ASSIGNMENT_ID }, 201)
        : call === 2
          ? json({ name: ASSIGNMENT_ID })
          : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, scope: SCOPE });
    const created = await client.createOrUpdateRegistrationAssignment(ASSIGNMENT_ID, body);
    expect(created.name).toBe(ASSIGNMENT_ID);
    const fetched = await client.getRegistrationAssignment(ASSIGNMENT_ID, undefined, true);
    expect(fetched.name).toBe(ASSIGNMENT_ID);
    await expect(client.deleteRegistrationAssignment(ASSIGNMENT_ID)).resolves.toBeUndefined();

    const expectedPath = `${SCOPE}/providers/Microsoft.ManagedServices/registrationAssignments/${ASSIGNMENT_ID}`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(expectedPath);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expandRegistrationDefinition")).toBe("true");
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("registration definition CRUD accepts 200 and 201", async () => {
    const body = {
      properties: {
        managedByTenantId: "83ace5cd-bcc3-441a-bd86-e6a75360cecc",
        authorizations: [{ principalId: "f98d86a2", roleDefinitionId: "acdd72a7" }],
      },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: DEFINITION_ID }, 201)
        : call === 2
          ? json({ value: [] })
          : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, scope: SCOPE });
    await expect(client.createOrUpdateRegistrationDefinition(DEFINITION_ID, body)).resolves.toEqual({
      name: DEFINITION_ID,
    });
    await expect(client.listRegistrationDefinitions()).resolves.toEqual({ value: [] });
    await expect(client.deleteRegistrationDefinition(DEFINITION_ID)).resolves.toBeUndefined();
    const base = `${SCOPE}/providers/Microsoft.ManagedServices/registrationDefinitions`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/${DEFINITION_ID}`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(base);
    expect(calls[2]?.method).toBe("DELETE");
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
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, missing scopes and traversal segments", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listRegistrationDefinitions()).toThrow("scope");
    expect(() => client.getRegistrationDefinition("../../etc/passwd", SCOPE)).toThrow("Unsafe path parameter");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "abc\r\nX-Injected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards a caller abort signal to the underlying fetch", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(() => {
      controller.abort();
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations({ signal: controller.signal })).resolves.toEqual({ value: [] });
    expect(controller.signal.aborted).toBe(true);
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

  test("registration_definitions_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEFINITION_ID }));
    const tools = createMcpTools(new OrchidClient({ fetch, scope: SCOPE }));
    const tool = tools.find((entry) => entry.name === "registration_definitions_get");
    if (!tool) {
      throw new Error("registration_definitions_get tool missing");
    }
    const result = await tool.handler({ registrationDefinitionId: DEFINITION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: DEFINITION_ID }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SCOPE}/providers/Microsoft.ManagedServices/registrationDefinitions/${DEFINITION_ID}`
    );
  });

  test("registration_assignments_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, scope: SCOPE }));
    const invalid = await server.callTool("registration_assignments_create_or_update", {
      registrationAssignmentId: ASSIGNMENT_ID,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("registration_assignments_create_or_update", {
      registrationAssignmentId: ASSIGNMENT_ID,
      body: { properties: { registrationDefinitionId: `/providers/x/${DEFINITION_ID}` } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete tools return an ok envelope and unknown tools error out", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, scope: SCOPE }));
    const deleted = await server.callTool("registration_definitions_delete", {
      registrationDefinitionId: DEFINITION_ID,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
