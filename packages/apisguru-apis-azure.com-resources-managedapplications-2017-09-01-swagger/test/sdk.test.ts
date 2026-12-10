import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Application,
  type ApplicationDefinition,
  type ApplicationListResult,
  type FetchLike,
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

const SUBSCRIPTION = "sub-1";
const RESOURCE_GROUP = "rg";
const APPLICATION_NAME = "myManagedApplication";

const APPLICATION: Application = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applications/${APPLICATION_NAME}`,
  kind: "ServiceCatalog",
  location: "East US 2",
  name: APPLICATION_NAME,
  properties: {
    managedResourceGroupId: "/subscriptions/sub-1/resourceGroups/myManagedRG",
    provisioningState: "Created",
  },
  type: "Microsoft.Solutions/applications",
};

const APPLICATION_LIST: ApplicationListResult = {
  value: [APPLICATION],
  nextLink: "https://management.azure.com/next",
};

const APPLICATION_DEFINITION: ApplicationDefinition = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applicationDefinitions/myManagedApplicationDef`,
  location: "East US 2",
  name: "myManagedApplicationDef",
  properties: {
    authorizations: [{ principalId: "validprincipalguid", roleDefinitionId: "validroleguid" }],
    description: "myManagedApplicationDef description",
    lockLevel: "ReadOnly",
  },
  type: "Microsoft.Solutions/applicationDefinitions",
};

const APPLICATION_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applications/${APPLICATION_NAME}`;
const DEFINITION_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applicationDefinitions/myManagedApplicationDef`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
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
      "DELETE /{applicationDefinitionId}",
      "GET /{applicationDefinitionId}",
      "PUT /{applicationDefinitionId}",
      "DELETE /{applicationId}",
      "GET /{applicationId}",
      "PATCH /{applicationId}",
      "PUT /{applicationId}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listApplicationsBySubscription hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listApplicationsBySubscription({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(APPLICATION_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Solutions/applications`);
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listApplicationsByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION_LIST));
    const client = createClient({ fetch });
    await client.listApplicationsByResourceGroup({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg with space",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.Solutions/applications`
    );
  });

  test("getApplication sends the bearer token and returns the application", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getApplication({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: APPLICATION_NAME,
    });
    expect(result).toEqual(APPLICATION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Solutions/applications/${APPLICATION_NAME}`
    );
  });

  test("createOrUpdateApplication issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateApplication(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        applicationName: APPLICATION_NAME,
      },
      APPLICATION
    );
    expect(result.properties?.provisioningState).toBe("Created");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(APPLICATION);
  });

  test("updateApplication issues PATCH on the named application", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...APPLICATION, tags: { env: "test" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateApplication(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        applicationName: APPLICATION_NAME,
      },
      { tags: { env: "test" } }
    );
    expect(result.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteApplication tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteApplication({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: APPLICATION_NAME,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getApplicationById keeps ARM id slashes in the path", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION));
    const client = new OrchidClient({ fetch });
    await client.getApplicationById({ applicationId: APPLICATION_ID });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(APPLICATION_ID);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateApplicationDefinitionById issues PUT on the definition id", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION_DEFINITION));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateApplicationDefinitionById(
      { applicationDefinitionId: DEFINITION_ID },
      APPLICATION_DEFINITION
    );
    expect(result.name).toBe("myManagedApplicationDef");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEFINITION_ID);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "429" }, 429, { "Retry-After": "0" }) : json(APPLICATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getApplication({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        applicationName: APPLICATION_NAME,
      })
    ).resolves.toEqual(APPLICATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listApplicationsBySubscription({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listApplicationsBySubscription({ subscriptionId: SUBSCRIPTION })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listApplicationsBySubscription({ subscriptionId: SUBSCRIPTION })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, traversal ids and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Solutions/applications")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() =>
      httpClient.listApplicationsByResourceGroup({ subscriptionId: SUBSCRIPTION, resourceGroupName: "" })
    ).toThrow("Missing required path parameter");
    expect(() => httpClient.getApplicationById({ applicationId: "/subscriptions/../../secrets" })).toThrow(
      "Invalid path parameter"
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
      client.listApplicationsBySubscription({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toContain(
      "PUT /{applicationId}"
    );
  });

  test("applications_list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(APPLICATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applications_list_by_subscription");
    if (!tool) {
      throw new Error("applications_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(APPLICATION_LIST));
  });

  test("applications_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("applications_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("applications_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: APPLICATION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("applications_create_or_update_by_id forwards the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("applications_create_or_update_by_id", {
      applicationId: APPLICATION_ID,
      body: { location: "East US 2", kind: "ServiceCatalog" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(APPLICATION));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "East US 2", kind: "ServiceCatalog" });
  });

  test("applications_delete_by_id serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("applications_delete_by_id", { applicationId: APPLICATION_ID });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
