import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE_NAME = "apim-orchid";
const TAG_RESOURCES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/tagResources`;

const SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;

const PAGE = {
  count: 1,
  value: [
    {
      id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/apis/petstore`,
      name: "petstore",
      type: "Microsoft.ApiManagement/service/apis",
      properties: { apiName: "petstore", apiRevision: "1", path: "pet", method: "GET", urlTemplate: "/pet" },
    },
  ],
};

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

type Handler = (req: Request, url: URL, call: number) => Response | Promise<Response>;

const calls: Recorded[] = [];
let handler: Handler = () => json({ value: [] });

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const server = Bun.serve({
  port: 0,
  fetch: async (req: Request) => {
    const url = new URL(req.url);
    const body = req.method === "GET" || req.method === "HEAD" ? null : await req.text();
    calls.push({ url, method: req.method, headers: new Headers(req.headers), body });
    return handler(req, url, calls.length);
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

beforeEach(() => {
  calls.length = 0;
  handler = () => json({ value: [] });
});

afterAll(() => {
  server.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(["TagResource_ListByService"]);
  });
});

describe("OrchidClient", () => {
  test("hits the tagResources collection with api-version and auth headers", async () => {
    handler = () => json(PAGE);
    const client = new OrchidClient({ baseUrl, accessToken: "token-123" });
    const result = await client.tagResourceListByService(SCOPE);
    expect(result).toEqual(PAGE as unknown as Record<string, unknown>);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.pathname).toBe(TAG_RESOURCES_PATH);
    expect(call?.method).toBe("GET");
    expect(call?.url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards $filter, $top, $skip and an api-version override", async () => {
    const client = createClient({ baseUrl, apiVersion: "custom-version" });
    await client.tagResourceListByService({ ...SCOPE, filter: "name eq 'tag1'", top: 10, skip: 5 });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'tag1'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("omits undefined optional query parameters", async () => {
    await new OrchidClient({ baseUrl }).tagResourceListByService(SCOPE);
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
  });

  test("returns nextLink and an empty value list unchanged", async () => {
    handler = () => json({ nextLink: "https://management.azure.com/next?page=2", value: [] });
    const result = await new OrchidClient({ baseUrl }).tagResourceListByService(SCOPE);
    expect(result.nextLink).toBe("https://management.azure.com/next?page=2");
    expect(result.value).toEqual([]);
  });

  test("resolves a function access token lazily on each request", async () => {
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.tagResourceListByService(SCOPE);
    await client.tagResourceListByService(SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    handler = (_req, _url, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE);
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagResourceListByService(SCOPE)).resolves.toEqual(PAGE as unknown as Record<string, unknown>);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    handler = () => json({ error: { code: "ServiceUnavailable" } }, 503);
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagResourceListByService(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    handler = () => json({ error: { code: "NotFound" } }, 404);
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    await expect(client.tagResourceListByService(SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    handler = () => new Response("{not-json", { status: 200 });
    await expect(new OrchidClient({ baseUrl, maxRetries: 0 }).tagResourceListByService(SCOPE)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("keeps the raw text body of a non-JSON error response", async () => {
    handler = () => new Response("gateway down", { status: 400 });
    const error = await new OrchidClient({ baseUrl, maxRetries: 0 })
      .tagResourceListByService(SCOPE)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("gateway down");
    }
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    const template = SDK_ENDPOINTS[0]?.path ?? "";
    expect(() => client.buildUrl(template, { ...SCOPE, resourceGroupName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(template, { ...SCOPE, serviceName: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(template, { subscriptionId: SUB_ID })).toThrow("Missing required path parameter");
  });

  test("rejects non-http base URLs and foreign origins", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/tagResources", {})).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl }).buildUrl("//evil.test/tagResources", {})).toThrow("URL origin mismatch");
  });

  test("rejects CRLF injection in header values", async () => {
    const client = new OrchidClient({ baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.tagResourceListByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    handler = () => new Promise<Response>((resolve) => setTimeout(() => resolve(json({ value: [] })), 300));
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const pending = client.tagResourceListByService(SCOPE, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toBeDefined();
  });

  test("aborts a request that exceeds the per-attempt timeout", async () => {
    handler = () => new Promise<Response>((resolve) => setTimeout(() => resolve(json({ value: [] })), 300));
    const client = new OrchidClient({ baseUrl, timeoutMs: 20, maxRetries: 0 });
    await expect(client.tagResourceListByService(SCOPE)).rejects.toBeDefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(1);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(SCOPE).success).toBe(true);
    }
  });

  test("tag_resource_list_by_service handler executes the SDK call", async () => {
    handler = () => json(PAGE);
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "tag_resource_list_by_service");
    if (!tool) {
      throw new Error("tag_resource_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    handler = () => json({ error: { code: "NotFound" } }, 404);
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const invalid = await server.callTool("tag_resource_list_by_service", { ...SCOPE, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_resource_list_by_service", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-39"
    );
  });
});

describe("additional behaviour", () => {
  test("per-call apiVersion option overrides the client default", async () => {
    const client = new OrchidClient({ baseUrl, apiVersion: "client-version" });
    await client.tagResourceListByService(SCOPE, { apiVersion: "call-version" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("call-version");
  });

  test("retries a 502 gateway error and then succeeds", async () => {
    handler = (_req, _url, call) => (call === 1 ? json({ error: { code: "BadGateway" } }, 502) : json(PAGE));
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.tagResourceListByService(SCOPE);
    expect(result.value?.length).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("encodes path parameters instead of echoing raw values", async () => {
    const url = new OrchidClient({ baseUrl }).buildUrl(SDK_ENDPOINTS[0]?.path ?? "", {
      ...SCOPE,
      serviceName: "apim orchid",
    });
    expect(url.pathname).toContain("/service/apim%20orchid/tagResources");
  });

  test("MCP tool rejects oversized or negative pagination input", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const negative = await server.callTool("tag_resource_list_by_service", { ...SCOPE, skip: -1 });
    expect(negative.isError).toBe(true);
    const zeroTop = await server.callTool("tag_resource_list_by_service", { ...SCOPE, top: 0 });
    expect(zeroTop.isError).toBe(true);
    const fractional = await server.callTool("tag_resource_list_by_service", { ...SCOPE, top: 1.5 });
    expect(fractional.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
