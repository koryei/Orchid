import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
} from "../src/index";

interface RecordedRequest {
  method: string;
  pathname: string;
  url: string;
  headers: Headers;
  body: string;
}

const requests: RecordedRequest[] = [];
let responder: (request: RecordedRequest) => Response = () =>
  json({ value: [], nextLink: null });
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const json = (
  payload: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req: Request): Promise<Response> => {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
      const recorded: RecordedRequest = {
        method: req.method.toUpperCase(),
        pathname: url.pathname,
        url: req.url,
        headers: req.headers,
        body,
      };
      requests.push(recorded);
      return responder(recorded);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const reset = (next?: (request: RecordedRequest) => Response): void => {
  requests.length = 0;
  responder = next ?? (() => json({ value: [], nextLink: null }));
};

const servicePath = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const contentTypePath = { ...servicePath, contentTypeId: "page" };
const contentItemPath = { ...contentTypePath, contentItemId: "item-1" };

const serviceBase =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const serviceTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK client", () => {
  it("exposes one unique manifest entry per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(pairs).toContain(`GET ${serviceTemplate}/contentTypes/{contentTypeId}`);
    expect(pairs).toContain(
      `HEAD ${serviceTemplate}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`
    );
  });

  it("lists content types with encoded path params, api-version and auth", async () => {
    reset(() => json({ value: [{ id: "page", name: "Page" }], nextLink: null }));
    const client = createClient({ baseUrl: `${baseUrl}/`, token: "token-1" });
    const response = await client.ContentType_ListByService({ path: servicePath });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const first = requests[0];
    expect(first?.method).toBe("GET");
    expect(first?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(first?.url ?? "");
    expect(url.origin).toBe(baseUrl);
    expect(url.pathname).toBe(`${serviceBase}/contentTypes`);
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
  });

  it("returns entity tags for HEAD requests without a parsed body", async () => {
    reset(() => new Response(null, { status: 200, headers: { etag: 'W/"abc"' } }));
    const client = createClient({ baseUrl });
    const response = await client.ContentItem_GetEntityTag({ path: contentItemPath });
    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBe('W/"abc"');
    expect(response.data).toBeUndefined();
    expect(requests[0]?.method).toBe("HEAD");
    expect(requests[0]?.pathname).toBe(`${serviceBase}/contentTypes/page/contentItems/item-1`);
  });

  it("sends JSON bodies and conditional headers when creating a content type", async () => {
    reset(() => json({ id: "c-banner", name: "Banner" }, 201));
    const client = createClient({ baseUrl });
    const response = await client.ContentType_CreateOrUpdate({
      path: { ...servicePath, contentTypeId: "c-banner" },
      headers: { "If-Match": "*" },
      body: { properties: { description: "Banner" } },
    });
    expect(response.status).toBe(201);
    const first = requests[0];
    expect(first?.method).toBe("PUT");
    expect(first?.headers.get("if-match")).toBe("*");
    expect(first?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(first?.body ?? "{}")).toEqual({ properties: { description: "Banner" } });
  });

  it("rejects calls with a missing path parameter", async () => {
    reset();
    const client = createClient({ baseUrl });
    await expect(
      client.ContentType_Get({ path: { ...servicePath, contentTypeId: "" } })
    ).rejects.toThrow(/Missing path parameter "contentTypeId"/);
    expect(requests).toHaveLength(0);
  });

  it("retries throttled responses honoring Retry-After", async () => {
    let attempt = 0;
    reset(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ id: "page", name: "Page" });
    });
    const client = createClient({ baseUrl, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.ContentType_Get({ path: contentTypePath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("gives up after the retry budget and surfaces status metadata", async () => {
    reset(() => json({ error: "unavailable" }, 503));
    const client = createClient({ baseUrl, retryBaseMs: 1, maxRetries: 1 });
    const failure = client.ContentItem_Delete({
      path: contentItemPath,
      headers: { "If-Match": "*" },
    });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 503 });
    expect(requests).toHaveLength(2);
  });
});

describe("MCP server", () => {
  it("exposes one strict tool with a handler per SDK endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of sdkKeys) expect(toolKeys.has(key)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    reset(() => json({ value: [{ id: "page" }], nextLink: null }));
    const mcp = createMcpServer({ baseUrl });
    const response = await mcp.callTool("apimanagement_content_content_item_list_by_service", {
      path: contentTypePath,
    });
    expect(response.status).toBe(200);
    expect(requests[0]?.pathname).toBe(`${serviceBase}/contentTypes/page/contentItems`);
  });

  it("rejects unknown tools and malformed tool input", async () => {
    reset();
    const mcp = createMcpServer({ baseUrl });
    await expect(mcp.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const deleteTool = MCP_TOOLS.find((tool) => tool.operationId === "ContentItem_Delete");
    expect(deleteTool).toBeDefined();
    await expect(
      deleteTool?.handler({ path: contentItemPath, unexpected: true })
    ).rejects.toThrow();
    await expect(
      deleteTool?.handler({ path: { ...contentItemPath, contentTypeId: "" } })
    ).rejects.toThrow();
    expect(requests).toHaveLength(0);
  });

  it("lists tool metadata for MCP discovery", () => {
    const mcp = createMcpServer();
    const listed = mcp.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.name.startsWith("apimanagement_content_"))).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
