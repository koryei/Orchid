import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { PROVISIONING_STATES, isProvisioningState } from "./states";
import {
  API_VERSION,
  ASSIGNMENT,
  ASSIGNMENT_ID,
  ASSIGNMENT_LIST,
  ASSIGNMENT_PATH,
  ASSIGNMENT_TEMPLATE,
  ASSIGNMENTS_PATH,
  ASSIGNMENTS_TEMPLATE,
  DEFINITION,
  DEFINITION_ID,
  DEFINITION_LIST,
  DEFINITION_PATH,
  DEFINITION_TEMPLATE,
  DEFINITIONS_PATH,
  DEFINITIONS_TEMPLATE,
  OPERATIONS,
  OPERATIONS_TEMPLATE,
  PROVIDER,
  SCOPE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const DEFINITION_LINK =
  "/subscriptions/sub/providers/Microsoft.ManagedServices/registrationDefinitions/26c128c2-fefa-4340-9bb1-8e081c90ada2";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${OPERATIONS_TEMPLATE}`,
      `GET ${ASSIGNMENTS_TEMPLATE}`,
      `DELETE ${ASSIGNMENT_TEMPLATE}`,
      `GET ${ASSIGNMENT_TEMPLATE}`,
      `PUT ${ASSIGNMENT_TEMPLATE}`,
      `GET ${DEFINITIONS_TEMPLATE}`,
      `DELETE ${DEFINITION_TEMPLATE}`,
      `GET ${DEFINITION_TEMPLATE}`,
      `PUT ${DEFINITION_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(ids.size).toBe(9);
  });

  test("fixtures only use provisioning states enumerated by the spec", () => {
    expect(PROVISIONING_STATES).toHaveLength(12);
    for (const state of PROVISIONING_STATES) {
      expect(isProvisioningState(state)).toBe(true);
    }
    expect(isProvisioningState("Unknown")).toBe(false);
    expect(isProvisioningState(DEFINITION.properties?.provisioningState ?? "")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(OPERATIONS_TEMPLATE);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("registrationAssignmentsList keeps scope slashes and forwards expand", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT_LIST));
    const client = createClient({ fetch });
    const result = await client.registrationAssignmentsList({
      scope: SCOPE,
      expandRegistrationDefinition: true,
    });
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls[0]?.url.pathname).toBe(ASSIGNMENTS_PATH);
    expect(calls[0]?.url.searchParams.get("$expandRegistrationDefinition")).toBe("true");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("registrationAssignmentsGet omits expand when not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new OrchidClient({ fetch });
    const result = await client.registrationAssignmentsGet({
      scope: SCOPE,
      registrationAssignmentId: ASSIGNMENT_ID,
    });
    expect(result.name).toBe(ASSIGNMENT_ID);
    expect(calls[0]?.url.pathname).toBe(ASSIGNMENT_PATH);
    expect(calls[0]?.url.searchParams.has("$expandRegistrationDefinition")).toBe(false);
  });

  test("registrationAssignmentsCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const body = { properties: { registrationDefinitionId: DEFINITION_LINK } };
    const result = await client.registrationAssignmentsCreateOrUpdate(
      { scope: SCOPE, registrationAssignmentId: ASSIGNMENT_ID },
      body
    );
    expect(result).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(ASSIGNMENT_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("registrationAssignmentsDelete resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.registrationAssignmentsDelete({ scope: SCOPE, registrationAssignmentId: ASSIGNMENT_ID })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("registrationDefinitionsList and Get address the definitions paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(DEFINITION_ID) ? json(DEFINITION) : json(DEFINITION_LIST)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.registrationDefinitionsList({ scope: SCOPE });
    expect(list.value?.[0]?.name).toBe(DEFINITION_ID);
    const single = await client.registrationDefinitionsGet({
      scope: SCOPE,
      registrationDefinitionId: DEFINITION_ID,
    });
    expect(single.properties?.managedByTenantId).toBe("83abe5cd-bcc3-441a-bd86-e6a75360cecc");
    expect(calls[0]?.url.pathname).toBe(DEFINITIONS_PATH);
    expect(calls[1]?.url.pathname).toBe(DEFINITION_PATH);
  });

  test("registrationDefinitionsCreateOrUpdate PUTs the definition body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.registrationDefinitionsCreateOrUpdate(
      { scope: SCOPE, registrationDefinitionId: DEFINITION_ID },
      DEFINITION
    );
    expect(result).toEqual(DEFINITION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(DEFINITION_PATH);
  });

  test("registrationDefinitionsDelete resolves on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.registrationDefinitionsDelete({ scope: SCOPE, registrationDefinitionId: DEFINITION_ID })
    ).resolves.toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(DEFINITION_PATH);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(OPERATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.registrationDefinitionsList({ scope: SCOPE }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound", message: "missing" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing parameters when building URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(`/{scope}${PROVIDER}/x`, { scope: "subscriptions/../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      client.buildUrl(`/{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}`, {
        scope: SCOPE,
        registrationAssignmentId: "../../etc/passwd",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(`/{scope}${PROVIDER}/x`)).toThrow("Missing required path parameter");
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl(OPERATIONS_TEMPLATE)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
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
    expect(keys).toEqual([
      `GET ${OPERATIONS_TEMPLATE}`,
      `GET ${ASSIGNMENTS_TEMPLATE}`,
      `DELETE ${ASSIGNMENT_TEMPLATE}`,
      `GET ${ASSIGNMENT_TEMPLATE}`,
      `PUT ${ASSIGNMENT_TEMPLATE}`,
      `GET ${DEFINITIONS_TEMPLATE}`,
      `DELETE ${DEFINITION_TEMPLATE}`,
      `GET ${DEFINITION_TEMPLATE}`,
      `PUT ${DEFINITION_TEMPLATE}`,
    ]);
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

  test("registration_assignments_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound", message: "missing" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("registration_assignments_list", {
      scope: SCOPE,
      expandRegistrationDefinition: "yes",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("registration_assignments_list", { scope: SCOPE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("registration_assignments_create_or_update rejects a non-guid id", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ASSIGNMENT)).fetch }));
    const result = await server.callTool("registration_assignments_create_or_update", {
      scope: SCOPE,
      registrationAssignmentId: "not-a-guid",
      registrationAssignment: { properties: { registrationDefinitionId: DEFINITION_LINK } },
    });
    expect(result.isError).toBe(true);
  });

  test("registration_definitions_get and delete handlers reach the API", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("registration_definitions_get", {
      scope: SCOPE,
      registrationDefinitionId: DEFINITION_ID,
    });
    expect(got.isError).toBeUndefined();
    expect(got.content[0]?.text).toBe(JSON.stringify(DEFINITION));
    const removed = await server.callTool("registration_definitions_delete", {
      scope: SCOPE,
      registrationDefinitionId: DEFINITION_ID,
    });
    expect(removed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
