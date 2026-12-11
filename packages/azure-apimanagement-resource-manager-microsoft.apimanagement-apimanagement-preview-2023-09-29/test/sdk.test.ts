import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string | undefined;
}

type Handler = (request: RecordedRequest, attempt: number) => Response | Promise<Response>;

const recorded: RecordedRequest[] = [];
let handler: Handler = () => new Response("{}", { status: 200 });
let attempts = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      attempts += 1;
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const entry: RecordedRequest = {
        method: request.method.toUpperCase(),
        pathname: url.pathname,
        search: url.searchParams,
        headers: new Headers(request.headers),
        body: body && body.length > 0 ? body : undefined,
      };
      recorded.push(entry);
      return handler(entry, attempts);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const reset = (next: Handler): void => {
  recorded.length = 0;
  attempts = 0;
  handler = next;
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const basePath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const fragmentPath = { ...basePath, id: "frag-1" };

describe("SDK client", () => {
  it("exposes an endpoint manifest covering every spec operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(pairs).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}/listReferences");
  });

  it("lists policy fragments with encoded path params, filter and api-version", async () => {
    reset(() => json({ value: [{ name: "frag-1" }], nextLink: null }));
    const client = createClient({ baseUrl, token: "token-1" });
    const response = await client.PolicyFragment_ListByService({
      path: basePath,
      query: { "$filter": "name eq 'frag'", "$top": 5, "$skip": 0 },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = recorded[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    expect(request?.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policyFragments"
    );
    expect(request?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(request?.search.get("$filter")).toBe("name eq 'frag'");
    expect(request?.search.get("$top")).toBe("5");
    expect(request?.search.get("$skip")).toBe("0");
  });

  it("gets a single fragment and surfaces its ETag header", async () => {
    reset(() => json({ name: "frag-1", properties: { value: "<xml/>" } }, 200, { etag: 'W/"abc"' }));
    const client = createClient({ baseUrl });
    const response = await client.PolicyFragment_Get({ path: fragmentPath, query: { format: "xml" } });
    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBe('W/"abc"');
    expect(recorded[0]?.pathname.endsWith("/policyFragments/frag-1")).toBe(true);
    expect(recorded[0]?.search.get("format")).toBe("xml");
  });

  it("rejects a call with a missing path parameter", async () => {
    reset(() => json({}));
    const client = createClient({ baseUrl });
    await expect(
      client.call("PolicyFragment_Get", { path: { ...basePath, id: "" } })
    ).rejects.toThrow(/Missing path parameter "id"/);
    expect(recorded).toHaveLength(0);
  });

  it("retries a 429 honoring Retry-After and then succeeds", async () => {
    reset((_request, attempt) =>
      attempt === 1
        ? json({ error: "throttled" }, 429, { "retry-after": "0" })
        : json({ name: "frag-1" })
    );
    const client = createClient({ baseUrl, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.PolicyFragment_GetEntityTag({ path: fragmentPath });
    expect(response.ok).toBe(true);
    expect(recorded).toHaveLength(2);
    expect(recorded[0]?.method).toBe("HEAD");
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    reset(() => json({ error: "unavailable" }, 503));
    const client = createClient({ baseUrl, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.PolicyFragment_ListByService({ path: basePath })).rejects.toMatchObject({
      status: 503,
    });
    expect(recorded).toHaveLength(2);
  });

  it("creates a fragment with a JSON body and conditional header", async () => {
    reset(() => json({ name: "frag-1" }, 201));
    const client = createClient({ baseUrl });
    const response = await client.PolicyFragment_CreateOrUpdate({
      path: fragmentPath,
      headers: { "If-Match": "*" },
      body: { properties: { value: "<fragment/>" } },
    });
    expect(response.status).toBe(201);
    const request = recorded[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ properties: { value: "<fragment/>" } });
  });

  it("deletes a fragment and surfaces error metadata on failure", async () => {
    reset(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl });
    const deleted = await client.PolicyFragment_Delete({ path: fragmentPath });
    expect(deleted.status).toBe(204);
    expect(deleted.data).toBeUndefined();
    expect(recorded[0]?.method).toBe("DELETE");

    reset(() => json({ error: { code: "NotFound" } }, 404));
    const failure = client.PolicyFragment_Get({ path: fragmentPath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: basePath, unexpected: true }).success).toBe(false);
    }
  });

  it("invokes the listReferences tool handler through the SDK client", async () => {
    reset(() => json({ value: [{ id: "/policy" }] }));
    const server2 = createMcpServer({ baseUrl });
    const response: SdkResponse = await server2.callTool(
      "apimanagement_policy_fragment_list_references",
      { path: fragmentPath, query: { top: 3, skip: 1 } }
    );
    expect(response.status).toBe(200);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.pathname.endsWith("/policyFragments/frag-1/listReferences")).toBe(true);
    expect(recorded[0]?.search.get("$top")).toBe("3");
    expect(recorded[0]?.search.get("$skip")).toBe("1");
  });

  it("maps the create tool body and rejects malformed input", async () => {
    reset(() => json({ name: "frag-1" }, 200));
    const server2 = createMcpServer({ baseUrl });
    await server2.callTool("apimanagement_policy_fragment_create_or_update", {
      path: fragmentPath,
      headers: { "If-Match": "*" },
      body: { properties: { value: "<fragment/>", format: "xml" } },
    });
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      properties: { value: "<fragment/>", format: "xml" },
    });
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "PolicyFragment_Get");
    expect(tool).toBeDefined();
    await expect(tool?.handler({ path: fragmentPath, query: { top: "many" } })).rejects.toThrow();
    await expect(server2.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  it("lists tool metadata for MCP discovery", () => {
    const server2 = createMcpServer();
    const listed = server2.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.name.startsWith("apimanagement_"))).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
