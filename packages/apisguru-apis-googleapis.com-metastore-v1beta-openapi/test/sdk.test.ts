import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataprocMetastoreClient,
  SDK_ENDPOINTS,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpTools } from "../src/mcp";

interface RecordedCall {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(
  handler: (call: RecordedCall, index: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return handler(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK endpoints", () => {
  test("SDK_ENDPOINTS covers all 24 OpenAPI operations without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(24);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("POST /v1beta/{service}:restore");
    expect(keys).toContain("GET /v1beta/{resource}:getIamPolicy");
  });

  test("listServices issues GET against the resolved parent path with query params", async () => {
    const { fetch, calls } = makeFetch(() =>
      jsonResponse({ services: [{ name: "projects/p/locations/us/services/s" }], nextPageToken: "t2" })
    );
    const client = new DataprocMetastoreClient({ fetch, baseUrl: "https://metastore.googleapis.com" });
    const response = await client.listServices("projects/p/locations/us", {
      query: { pageSize: 5, pageToken: "t1" },
    });

    expect(response.services?.length).toBe(1);
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe("/v1beta/projects/p/locations/us/services");
    expect(call?.url.searchParams.get("pageSize")).toBe("5");
    expect(call?.url.searchParams.get("pageToken")).toBe("t1");
    expect(call?.body).toBeUndefined();
  });

  test("getMetadataImport keeps slashes in resource names and encodes special characters", async () => {
    const { fetch, calls } = makeFetch(() => jsonResponse({ name: "imports/1" }));
    const client = new DataprocMetastoreClient({ fetch });
    const result = await client.getMetadataImport(
      "projects/p/locations/us/services/s/metadataImports/a b"
    );

    expect(result.name).toBe("imports/1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(
      "/v1beta/projects/p/locations/us/services/s/metadataImports/a%20b"
    );
  });

  test("createService sends a JSON body plus serviceId and requestId query params", async () => {
    const { fetch, calls } = makeFetch(() => jsonResponse({ name: "operations/op1", done: false }));
    const client = new DataprocMetastoreClient({
      fetch,
      accessToken: "token-123",
      headers: { "X-Goog-User-Project": "p" },
    });
    const operation = await client.createService(
      "projects/p/locations/us",
      { name: "projects/p/locations/us/services/s" },
      { query: { serviceId: "s", requestId: "00000000-0000-0000-0000-000000000001" } }
    );

    expect(operation.done).toBe(false);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("X-Goog-User-Project")).toBe("p");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "projects/p/locations/us/services/s" });
    expect(call?.url.searchParams.get("serviceId")).toBe("s");
    expect(call?.url.searchParams.get("requestId")).toBe(
      "00000000-0000-0000-0000-000000000001"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = makeFetch((_call, index) =>
      index === 0
        ? jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" })
        : jsonResponse({ locations: [{ locationId: "us" }] })
    );
    const client = new DataprocMetastoreClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const response = await client.listLocations("projects/p");

    expect(response.locations?.length).toBe(1);
    expect(calls.length).toBe(2);
  });

  test("throws a typed ApiError for terminal non-2xx responses", async () => {
    const { fetch } = makeFetch(() => jsonResponse({ error: { message: "nope" } }, 404));
    const client = new DataprocMetastoreClient({ fetch, maxRetries: 0 });

    let caught: unknown = null;
    try {
      await client.queryMetadata("projects/p/locations/us/services/s", { query: "select 1" });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(404);
  });

  test("buildUrl rejects path traversal segments and missing path params", () => {
    const client = new DataprocMetastoreClient({ fetch: async () => jsonResponse({}) });
    expect(() => client.buildUrl("/v1beta/{name}", { name: "projects/../secret" })).toThrow(
      "Unsafe path segment"
    );
    expect(() => client.buildUrl("/v1beta/{name}", { name: "projects/%2e%2e/secret" })).toThrow(
      "Unsafe path segment"
    );
    expect(() => client.buildUrl("/v1beta/{name}", {})).toThrow("Missing required path parameter");
  });

  test("header values containing CRLF are rejected before the request is sent", async () => {
    const { fetch, calls } = makeFetch(() => jsonResponse({}));
    const client = new DataprocMetastoreClient({ fetch, headers: { "X-Bad": "a\r\nb" } });

    let caught: unknown = null;
    try {
      await client.listLocations("projects/p");
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
    expect((caught as Error).message).toContain("CRLF");
    expect(calls.length).toBe(0);
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes a strict Zod schema and handler for every SDK endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("get_iam_policy handler forwards options.requestedPolicyVersion to the SDK", async () => {
    const { fetch, calls } = makeFetch(() => jsonResponse({ version: 3, bindings: [] }));
    const tools = createMcpTools(new DataprocMetastoreClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_iam_policy");
    expect(tool).toBeDefined();
    const result = await tool?.handler({
      resource: "projects/p/locations/us/services/s/databases/d/tables/t",
      requestedPolicyVersion: 3,
    });

    expect(result?.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(calls[0]?.url.pathname).toBe(
      "/v1beta/projects/p/locations/us/services/s/databases/d/tables/t:getIamPolicy"
    );
    expect(result?.content[0]?.text).toContain("\"version\":3");
  });

  test("handlers reject invalid input with a strict-schema error result", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "test_iam_permissions");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ resource: "projects/p", permissions: [] });
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text.length).toBeGreaterThan(0);

    const unexpected = await tool?.handler({ resource: "projects/p", permissions: ["a"], extra: 1 });
    expect(unexpected?.isError).toBe(true);
  });

  test("MCP_SERVER.callTool reports unknown tools and handlers return JSON text", async () => {
    const known = await MCP_SERVER.callTool("unknown_tool_name", {});
    expect(known.isError).toBe(true);

    const { fetch } = makeFetch(() => jsonResponse({ success: true }));
    const tools = createMcpTools(new DataprocMetastoreClient({ fetch }));
    const removeTool = tools.find((entry) => entry.name === "remove_iam_policy");
    const result = await removeTool?.handler({
      resource: "projects/p/locations/us/services/s/databases/d",
      asynchronous: true,
    });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toBe("{\"success\":true}");
  });

  test("listTools mirrors the catalogue metadata", () => {
    const listed = MCP_SERVER.listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    expect(listed.map((entry) => entry.name)).toContain("export_metadata");
  });
});
