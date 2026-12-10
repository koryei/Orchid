import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCOUNT_PARAMS,
  ACCOUNT_PATH,
  ACTIVITIES_TEMPLATE,
  ACTIVITY_CONTRACT,
  ACTIVITY_LIST,
  ACTIVITY_NAME,
  ACTIVITY_PARAMS,
  ACTIVITY_PATH,
  ACTIVITY_TEMPLATE,
  MODULE_CONTRACT,
  MODULE_CREATE_BODY,
  MODULE_LIST,
  MODULE_OBJECT_TYPES_TEMPLATE,
  MODULE_PARAMS,
  MODULE_PATH,
  MODULE_TEMPLATE,
  MODULE_TYPE_PARAMS,
  MODULE_TYPES_TEMPLATE,
  MODULE_UPDATE_BODY,
  MODULES_TEMPLATE,
  OBJECT_TYPES_TEMPLATE,
  TYPE_FIELDS,
  TYPE_NAME,
  TYPE_PARAMS,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const EXPECTED_ENDPOINTS = [
  `GET ${MODULES_TEMPLATE}`,
  `DELETE ${MODULE_TEMPLATE}`,
  `GET ${MODULE_TEMPLATE}`,
  `PATCH ${MODULE_TEMPLATE}`,
  `PUT ${MODULE_TEMPLATE}`,
  `GET ${ACTIVITIES_TEMPLATE}`,
  `GET ${ACTIVITY_TEMPLATE}`,
  `GET ${MODULE_OBJECT_TYPES_TEMPLATE}`,
  `GET ${MODULE_TYPES_TEMPLATE}`,
  `GET ${OBJECT_TYPES_TEMPLATE}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("moduleListByAutomationAccount sends api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.moduleListByAutomationAccount(ACCOUNT_PARAMS);
    expect(result).toEqual(MODULE_LIST);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`${ACCOUNT_PATH}/modules`);
    expect(call?.url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("moduleGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.moduleGet({ ...MODULE_PARAMS, moduleName: "Azure RM" });
    expect(result).toEqual(MODULE_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/modules/Azure%20RM`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("moduleCreateOrUpdate PUTs the JSON body and moduleUpdate PATCHes it", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE_CONTRACT));
    const client = new OrchidClient({ fetch });
    await client.moduleCreateOrUpdate(MODULE_PARAMS, MODULE_CREATE_BODY);
    await client.moduleUpdate(MODULE_PARAMS, MODULE_UPDATE_BODY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(MODULE_CREATE_BODY);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(MODULE_UPDATE_BODY);
    expect(calls[0]?.url.pathname).toBe(MODULE_PATH);
    expect(calls[1]?.url.pathname).toBe(MODULE_PATH);
  });

  test("activityListByModule and activityGet hit their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(ACTIVITY_NAME) ? json(ACTIVITY_CONTRACT) : json(ACTIVITY_LIST)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.activityListByModule(MODULE_PARAMS);
    const one = await client.activityGet(ACTIVITY_PARAMS);
    expect(list).toEqual(ACTIVITY_LIST);
    expect(one).toEqual(ACTIVITY_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${MODULE_PATH}/activities`);
    expect(calls[1]?.url.pathname).toBe(ACTIVITY_PATH);
  });

  test("type field operations resolve their distinct templates", async () => {
    const { fetch, calls } = mockFetch(() => json(TYPE_FIELDS));
    const client = new OrchidClient({ fetch });
    const moduleAndType = await client.objectDataTypesListFieldsByModuleAndType(MODULE_TYPE_PARAMS);
    const byType = await client.fieldsListByType(MODULE_TYPE_PARAMS);
    const acrossModules = await client.objectDataTypesListFieldsByType(TYPE_PARAMS);
    expect(moduleAndType).toEqual(TYPE_FIELDS);
    expect(byType).toEqual(TYPE_FIELDS);
    expect(acrossModules).toEqual(TYPE_FIELDS);
    expect(calls[0]?.url.pathname).toBe(`${MODULE_PATH}/objectDataTypes/${TYPE_NAME}/fields`);
    expect(calls[1]?.url.pathname).toBe(`${MODULE_PATH}/types/${TYPE_NAME}/fields`);
    expect(calls[2]?.url.pathname).toBe(`${ACCOUNT_PATH}/objectDataTypes/${TYPE_NAME}/fields`);
  });

  test("moduleDelete returns undefined for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.moduleDelete(MODULE_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(MODULE_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(MODULE_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.moduleGet(MODULE_PARAMS)).resolves.toEqual(MODULE_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.moduleGet(MODULE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.moduleGet(MODULE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.moduleGet(MODULE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Automation", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.moduleGet(MODULE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("module_list_by_automation_account handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(MODULE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "module_list_by_automation_account");
    if (!tool) {
      throw new Error("module_list_by_automation_account tool missing");
    }
    const result = await tool.handler(ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(MODULE_LIST));
  });

  test("module_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("module_get", { ...MODULE_PARAMS, resourceGroupName: "bad group!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("module_get", MODULE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("module_create_or_update forwards the body to the PUT endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(MODULE_CONTRACT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("module_create_or_update", {
      ...MODULE_PARAMS,
      body: MODULE_CREATE_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(MODULE_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(MODULE_CREATE_BODY);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
