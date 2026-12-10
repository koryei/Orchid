import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedApplicationsClient,
  SDK_ENDPOINTS,
  createClient,
  type Application,
  type ApplicationDefinition,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-managed";
const APPLICATION_NAME = "myManagedApplication";
const DEFINITION_NAME = "myManagedApplicationDef";
const APPLICATION_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applications/${APPLICATION_NAME}`;
const DEFINITION_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applicationDefinitions/${DEFINITION_NAME}`;

const application: Application = {
  id: APPLICATION_ID,
  kind: "ServiceCatalog",
  location: "East US 2",
  name: APPLICATION_NAME,
  properties: {
    managedResourceGroupId: `/subscriptions/${SUBSCRIPTION}/resourceGroups/managed-rg`,
    provisioningState: "Created",
  },
};

const definition: ApplicationDefinition = {
  id: DEFINITION_ID,
  location: "East US 2",
  name: DEFINITION_NAME,
  properties: {
    authorizations: [{ principalId: "principal", roleDefinitionId: "role" }],
    lockLevel: "ReadOnly",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}",
      "DELETE /{applicationId}",
      "GET /{applicationId}",
      "PATCH /{applicationId}",
      "PUT /{applicationId}",
      "DELETE /{applicationDefinitionId}?disambiguation_dummy",
      "GET /{applicationDefinitionId}?disambiguation_dummy",
      "PUT /{applicationDefinitionId}?disambiguation_dummy",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("ManagedApplicationsClient", () => {
  test("listApplicationsBySubscription targets the management host with api-version and auth", async () => {
    const payload = { value: [application], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagedApplicationsClient({ fetch, token: "secret-token" });
    const result = await client.listApplicationsBySubscription(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Solutions/applications`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("application definition CRUD maps to the documented methods and paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [definition] }) : call === 4 ? new Response(null, { status: 204 }) : json(definition)
    );
    const client = createClient({ fetch });
    const listed = await client.listApplicationDefinitionsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(listed).toEqual({ value: [definition] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applicationDefinitions`
    );

    const fetched = await client.getApplicationDefinition(SUBSCRIPTION, RESOURCE_GROUP, DEFINITION_NAME);
    expect(fetched).toEqual(definition);
    expect(calls[1]?.method).toBe("GET");

    const created = await client.createOrUpdateApplicationDefinition(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      DEFINITION_NAME,
      definition
    );
    expect(created).toEqual(definition);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(definition);

    await expect(
      client.deleteApplicationDefinition(SUBSCRIPTION, RESOURCE_GROUP, DEFINITION_NAME)
    ).resolves.toBeUndefined();
    expect(calls[3]?.method).toBe("DELETE");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applicationDefinitions/${DEFINITION_NAME}`
    );
  });

  test("application create, get, patch and delete by resource group", async () => {
    const patched: Application = { ...application, tags: { env: "prod" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(application, 201)
        : call === 2
          ? json(application)
          : call === 3
            ? json(patched)
            : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });

    const created = await client.createOrUpdateApplication(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      APPLICATION_NAME,
      application
    );
    expect(created).toEqual(application);
    expect(calls[0]?.method).toBe("PUT");

    const fetched = await client.getApplication(SUBSCRIPTION, RESOURCE_GROUP, APPLICATION_NAME);
    expect(fetched).toEqual(application);

    const updated = await client.updateApplication(SUBSCRIPTION, RESOURCE_GROUP, APPLICATION_NAME, {
      tags: { env: "prod" },
    });
    expect(updated).toEqual(patched);
    expect(calls[2]?.method).toBe("PATCH");

    await client.deleteApplication(SUBSCRIPTION, RESOURCE_GROUP, APPLICATION_NAME);
    expect(calls[3]?.method).toBe("DELETE");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applications/${APPLICATION_NAME}`
    );
  });

  test("by-id operations keep the fully qualified id as a multi-segment path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(application)
        : call === 2
          ? json(application)
          : call === 3
            ? json(application)
            : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });

    await client.getApplicationById(APPLICATION_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(APPLICATION_ID);

    await client.updateApplicationById(APPLICATION_ID, { tags: { a: "b" } });
    expect(calls[1]?.method).toBe("PATCH");

    await client.createOrUpdateApplicationById(APPLICATION_ID, application);
    expect(calls[2]?.method).toBe("PUT");

    await client.deleteApplicationById(APPLICATION_ID);
    expect(calls[3]?.method).toBe("DELETE");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("application definition by-id operations use the x-ms-paths route", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(definition) : call === 2 ? json(definition) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });

    const fetched = await client.getApplicationDefinitionById(DEFINITION_ID);
    expect(fetched).toEqual(definition);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEFINITION_ID);

    await client.createOrUpdateApplicationDefinitionById(DEFINITION_ID, definition);
    expect(calls[1]?.method).toBe("PUT");

    await client.deleteApplicationDefinitionById(DEFINITION_ID);
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorMessage: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [application] })
    );
    const client = new ManagedApplicationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listApplicationsBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [application] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ errorMessage: "down" }, 503));
    const failing = new ManagedApplicationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listApplicationsBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorMessage: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new ManagedApplicationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getApplicationById("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ManagedApplicationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listApplicationsBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new ManagedApplicationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const crlf = new ManagedApplicationsClient({ fetch: mockFetch(() => json({})).fetch, token: "a\r\nb" });
    await expect(crlf.listApplicationsBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("applications_list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [application] }));
    const tools = createMcpTools(new ManagedApplicationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applications_list_by_subscription");
    if (!tool) {
      throw new Error("applications_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [application] }));
  });

  test("applications_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorMessage: "forbidden" }, 403));
    const server = createMcpServer(new ManagedApplicationsClient({ fetch }));
    const invalid = await server.callTool("applications_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("applications_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: APPLICATION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("applications_create_or_update_by_id forwards the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json(application));
    const server = createMcpServer(new ManagedApplicationsClient({ fetch }));
    const result = await server.callTool("applications_create_or_update_by_id", {
      applicationId: APPLICATION_ID,
      body: application,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(APPLICATION_ID);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(application);
  });

  test("application_definitions_delete_by_id resolves and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new ManagedApplicationsClient({ fetch }));
    const result = await server.callTool("application_definitions_delete_by_id", {
      applicationDefinitionId: DEFINITION_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
