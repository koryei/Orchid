import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BUILT_IN_BASE,
  BUILT_IN_NAME,
  BUILT_IN_POLICY,
  CREATE_BODY,
  MG_BASE,
  MG_ID,
  POLICY,
  POLICY_LIST,
  POLICY_NAME,
  SUB_BASE,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: BUILT_IN_BASE,
      operationId: "PolicyDefinitions_ListBuiltIn",
    });
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "PolicyDefinitions_ListBuiltIn",
      "PolicyDefinitions_GetBuiltIn",
      "PolicyDefinitions_ListByManagementGroup",
      "PolicyDefinitions_DeleteAtManagementGroup",
      "PolicyDefinitions_GetAtManagementGroup",
      "PolicyDefinitions_CreateOrUpdateAtManagementGroup",
      "PolicyDefinitions_List",
      "PolicyDefinitions_Delete",
      "PolicyDefinitions_Get",
      "PolicyDefinitions_CreateOrUpdate",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("policyDefinitionsListBuiltIn hits the provider path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.policyDefinitionsListBuiltIn();
    expect(result).toEqual(POLICY_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(BUILT_IN_BASE);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("policyDefinitionsGetBuiltIn interpolates the definition name", async () => {
    const { fetch, calls } = mockFetch(() => json(BUILT_IN_POLICY));
    const client = createClient({ fetch });
    const result = await client.policyDefinitionsGetBuiltIn(BUILT_IN_NAME);
    expect(result.properties?.policyType).toBe("BuiltIn");
    expect(calls[0]?.url.pathname).toBe(`${BUILT_IN_BASE}/${BUILT_IN_NAME}`);
  });

  test("management group list/get/delete/createOrUpdate use the management group paths", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json(POLICY, 201);
      }
      if (call === 1) {
        return json(POLICY_LIST);
      }
      return json(POLICY);
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.policyDefinitionsListByManagementGroup({ managementGroupId: MG_ID });
    expect(listed.value).toHaveLength(1);
    const got = await client.policyDefinitionsGetAtManagementGroup({
      managementGroupId: MG_ID,
      policyDefinitionName: POLICY_NAME,
    });
    expect(got.name).toBe(POLICY_NAME);
    const created = await client.policyDefinitionsCreateOrUpdateAtManagementGroup(
      { managementGroupId: MG_ID, policyDefinitionName: POLICY_NAME },
      CREATE_BODY
    );
    expect(created.name).toBe(POLICY_NAME);
    const deleted = await client.policyDefinitionsDeleteAtManagementGroup({
      managementGroupId: MG_ID,
      policyDefinitionName: POLICY_NAME,
    });
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      MG_BASE,
      `${MG_BASE}/${POLICY_NAME}`,
      `${MG_BASE}/${POLICY_NAME}`,
      `${MG_BASE}/${POLICY_NAME}`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("subscription list/get/delete/createOrUpdate use the subscription paths", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(POLICY, 201);
      }
      return call === 1 ? json(POLICY_LIST) : json(POLICY);
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.policyDefinitionsList(SUB_ID);
    expect(listed.nextLink).toBe("https://management.azure.com/next");
    const got = await client.policyDefinitionsGet({ subscriptionId: SUB_ID, policyDefinitionName: POLICY_NAME });
    expect(got.id).toBe(`${SUB_BASE}/${POLICY_NAME}`);
    await client.policyDefinitionsCreateOrUpdate(
      { subscriptionId: SUB_ID, policyDefinitionName: POLICY_NAME },
      CREATE_BODY
    );
    await client.policyDefinitionsDelete({ subscriptionId: SUB_ID, policyDefinitionName: POLICY_NAME });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SUB_BASE}`,
      `GET ${SUB_BASE}/${POLICY_NAME}`,
      `PUT ${SUB_BASE}/${POLICY_NAME}`,
      `DELETE ${SUB_BASE}/${POLICY_NAME}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.policyDefinitionsGet({ subscriptionId: SUB_ID, policyDefinitionName: POLICY_NAME })
    ).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policyDefinitionsListBuiltIn().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.policyDefinitionsGetBuiltIn(BUILT_IN_NAME)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const badClient = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(badClient.policyDefinitionsListBuiltIn()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and unsupported base URL protocols", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(BUILT_IN_BASE)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.policyDefinitionsListBuiltIn()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.policyDefinitionsListBuiltIn({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_definitions_list_built_in handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLICY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_list_built_in");
    if (!tool) {
      throw new Error("policy_definitions_list_built_in tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_LIST));
  });

  test("policy_definitions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_definitions_get", { subscriptionId: SUB_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_definitions_get", {
      subscriptionId: SUB_ID,
      policyDefinitionName: POLICY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("management group create/delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(POLICY, 201)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("policy_definitions_create_or_update_at_management_group", {
      managementGroupId: MG_ID,
      policyDefinitionName: POLICY_NAME,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(POLICY_NAME);
    const deleted = await server.callTool("policy_definitions_delete_at_management_group", {
      managementGroupId: MG_ID,
      policyDefinitionName: POLICY_NAME,
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("subscription tools reach their endpoints and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("policy_definitions_list", { subscriptionId: SUB_ID });
    expect(listed.isError).toBeUndefined();
    const got = await server.callTool("policy_definitions_get", {
      subscriptionId: SUB_ID,
      policyDefinitionName: POLICY_NAME,
    });
    expect(got.isError).toBeUndefined();
    const createResult = await server.callTool("policy_definitions_create_or_update", {
      subscriptionId: SUB_ID,
      policyDefinitionName: POLICY_NAME,
      body: CREATE_BODY,
    });
    expect(createResult.isError).toBeUndefined();
    expect(calls).toHaveLength(3);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
