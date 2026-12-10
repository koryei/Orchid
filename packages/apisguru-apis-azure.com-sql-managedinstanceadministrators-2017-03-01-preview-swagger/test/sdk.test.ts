import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedInstanceAdministratorsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  AdministratorsCreateOrUpdateInput,
  AdministratorsListByInstanceInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const ADMINISTRATORS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/administrators";
const ADMINISTRATOR_TEMPLATE = `${ADMINISTRATORS_TEMPLATE}/{administratorName}`;

const ADMINISTRATORS_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Sql/managedInstances/mi-1/administrators";
const ADMINISTRATOR_PATH = `${ADMINISTRATORS_PATH}/ActiveDirectory`;

const ADMINISTRATOR = {
  id: ADMINISTRATOR_PATH,
  name: "ActiveDirectory",
  type: "Microsoft.Sql/managedInstances/administrators",
  properties: {
    administratorType: "ActiveDirectory",
    login: "bob@contoso.com",
    sid: "44444444-3333-2222-1111-000000000000",
    tenantId: "55555555-4444-3333-2222-111111111111",
  },
};

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  managedInstanceName: "mi-1",
};

const administratorScope = { ...scope, administratorName: "ActiveDirectory" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 4 administrator operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${ADMINISTRATORS_TEMPLATE}`)).toBe(true);
    expect(keys.has(`DELETE ${ADMINISTRATOR_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${ADMINISTRATOR_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PUT ${ADMINISTRATOR_TEMPLATE}`)).toBe(true);
  });

  test("every SDK endpoint declares an operationId", () => {
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.startsWith("ManagedInstanceAdministrators_")).toBe(true);
    }
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("sql_managed_instance_administrators_get")?.path).toBe(ADMINISTRATOR_TEMPLATE);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(ADMINISTRATORS_TEMPLATE, scope)).toBe(ADMINISTRATORS_PATH);
    expect(buildPath(ADMINISTRATOR_TEMPLATE, administratorScope)).toBe(ADMINISTRATOR_PATH);
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath(ADMINISTRATORS_TEMPLATE, { subscriptionId: "sub-1" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ManagedInstanceAdministratorsClient", () => {
  test("listByInstance calls the administrators endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [ADMINISTRATOR], nextLink: "next-page" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByInstance(scope);

    expect(result?.value?.[0]?.properties?.login).toBe("bob@contoso.com");
    expect(result?.nextLink).toBe("next-page");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ADMINISTRATORS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("deleteAdministrator accepts a 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteAdministrator(administratorScope);

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(new URL(call?.url ?? "").pathname).toBe(ADMINISTRATOR_PATH);
  });

  test("getAdministrator returns the administrator contract", async () => {
    const mock = makeFetch([jsonResponse(ADMINISTRATOR)]);
    const client = new ManagedInstanceAdministratorsClient({ fetch: mock.fetch });
    const result = await client.getAdministrator(administratorScope);

    expect(result?.name).toBe("ActiveDirectory");
    expect(result?.properties?.tenantId).toBe("55555555-4444-3333-2222-111111111111");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateAdministrator PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(ADMINISTRATOR, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      properties: {
        administratorType: "ActiveDirectory" as const,
        login: "bob@contoso.com",
        sid: "44444444-3333-2222-1111-000000000000",
      },
    };
    const result = await client.createOrUpdateAdministrator({ ...administratorScope, body });

    expect(result?.name).toBe("ActiveDirectory");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(new URL(call?.url ?? "").pathname).toBe(ADMINISTRATOR_PATH);
  });

  test("honours a custom baseUrl and apiVersion", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", apiVersion: "2099-01-01" });
    await client.listByInstance(scope);

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [ADMINISTRATOR] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByInstance(scope);

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listByInstance(scope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAdministrator(administratorScope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByInstance(scope)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty managed instance name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByInstance({ ...scope, managedInstanceName: "" })).rejects.toThrow(
      "managedInstanceName is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listByInstance(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listByInstance(scope)).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("list tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [ADMINISTRATOR] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instance_administrators_list_by_instance");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(scope);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("get tool returns the administrator contract", async () => {
    const mock = makeFetch([jsonResponse(ADMINISTRATOR)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instance_administrators_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(administratorScope);
    expect(result).toEqual(ADMINISTRATOR);
  });

  test("delete tool resolves a 200 and reports deletion", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instance_administrators_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(administratorScope);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("create_or_update tool sends the administrator body", async () => {
    const mock = makeFetch([jsonResponse(ADMINISTRATOR)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instance_administrators_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...administratorScope,
      body: { properties: { administratorType: "ActiveDirectory", login: "bob@contoso.com", sid: "sid-1" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("bob@contoso.com");
  });

  test("create_or_update tool rejects an invalid administrator type", async () => {
    const mock = makeFetch([jsonResponse(ADMINISTRATOR)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instance_administrators_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...administratorScope,
      body: { properties: { administratorType: "SqlLogin", login: "bob@contoso.com", sid: "sid-1" } },
    });
    expect(parsed.success).toBe(false);
  });
});

describe("Zod schemas", () => {
  test("AdministratorsListByInstanceInput rejects unknown properties", () => {
    expect(AdministratorsListByInstanceInput.safeParse({ ...scope, unexpected: true }).success).toBe(false);
  });

  test("AdministratorsListByInstanceInput rejects an empty subscription id", () => {
    expect(AdministratorsListByInstanceInput.safeParse({ ...scope, subscriptionId: "" }).success).toBe(false);
  });

  test("AdministratorsCreateOrUpdateInput requires the body", () => {
    expect(AdministratorsCreateOrUpdateInput.safeParse(administratorScope).success).toBe(false);
    expect(
      AdministratorsCreateOrUpdateInput.safeParse({
        ...administratorScope,
        body: { properties: { administratorType: "ActiveDirectory", login: "bob@contoso.com", sid: "sid-1" } },
      }).success
    ).toBe(true);
  });
});
