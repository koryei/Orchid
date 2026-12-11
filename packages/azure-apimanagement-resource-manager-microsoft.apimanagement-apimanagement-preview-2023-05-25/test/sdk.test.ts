import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiManagementError, PolicyFragmentClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedRequest {
  method: string;
  path: string;
  search: string;
  headers: Headers;
  body: string;
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SERVICE = "apim-orchid";

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const requests: RecordedRequest[] = [];
const queue: Response[] = [];

function enqueue(response: Response): void {
  queue.push(response);
}

function json(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
      requests.push({ method: req.method, path: url.pathname, search: url.search, headers: req.headers, body });
      return queue.shift() ?? json(200, { value: [] });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(extra: { maxRetries?: number; baseDelayMs?: number } = {}): PolicyFragmentClient {
  return new PolicyFragmentClient({
    baseUrl,
    token: "test-token",
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

function reset(): void {
  requests.length = 0;
  queue.length = 0;
}

describe("PolicyFragmentClient", () => {
  test("listByService issues an authenticated GET with api-version and OData options", async () => {
    reset();
    enqueue(json(200, { value: [{ name: "frag-1" }], count: 1 }));
    const client = makeClient();
    const page = await client.listByService(SUB, RG, SERVICE, { filter: "name eq 'frag-1'", top: 5 });
    expect(page.count).toBe(1);
    expect(requests).toHaveLength(1);
    const call = requests[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/policyFragments`
    );
    const search = new URLSearchParams(call?.search);
    expect(search.get("api-version")).toBe("2023-05-01-preview");
    expect(search.get("$filter")).toBe("name eq 'frag-1'");
    expect(search.get("$top")).toBe("5");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("get reads a single fragment by id", async () => {
    reset();
    enqueue(json(200, { name: "frag-1", properties: { value: "<policies />", format: "xml" } }));
    const client = makeClient();
    const fragment = await client.get(SUB, RG, SERVICE, "frag-1", "rawxml");
    expect(fragment.properties?.format).toBe("xml");
    const call = requests[0];
    expect(call?.method).toBe("GET");
    expect(call?.path.endsWith("/policyFragments/frag-1")).toBe(true);
    expect(new URLSearchParams(call?.search).get("format")).toBe("rawxml");
  });

  test("getEntityTag sends a HEAD request", async () => {
    reset();
    enqueue(new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } }));
    const client = makeClient();
    await expect(client.getEntityTag(SUB, RG, SERVICE, "frag-1")).resolves.toBeUndefined();
    expect(requests[0]?.method).toBe("HEAD");
    expect(requests[0]?.path.endsWith("/policyFragments/frag-1")).toBe(true);
  });

  test("createOrUpdate PUTs a JSON body and forwards If-Match", async () => {
    reset();
    enqueue(json(201, { name: "frag-1" }));
    const client = makeClient();
    const created = await client.createOrUpdate(
      SUB,
      RG,
      SERVICE,
      "frag-1",
      { properties: { value: "<policies />", format: "xml" } },
      "W/\"abc\""
    );
    expect(created.name).toBe("frag-1");
    const call = requests[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("If-Match")).toBe("W/\"abc\"");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { value: "<policies />", format: "xml" } });
  });

  test("delete accepts a 200 response and sends If-Match", async () => {
    reset();
    enqueue(new Response(null, { status: 200 }));
    const client = makeClient();
    await expect(client.delete(SUB, RG, SERVICE, "frag-1", "W/\"abc\"")).resolves.toBeUndefined();
    expect(requests[0]?.method).toBe("DELETE");
    expect(requests[0]?.headers.get("If-Match")).toBe("W/\"abc\"");
  });

  test("listReferences POSTs and returns the referencing resources", async () => {
    reset();
    enqueue(json(200, { value: [{ id: "/policy-1" }], count: 1 }));
    const client = makeClient();
    const refs = await client.listReferences(SUB, RG, SERVICE, "frag-1", { top: 10 });
    expect(refs.value).toHaveLength(1);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.path.endsWith("/policyFragments/frag-1/listReferences")).toBe(true);
    expect(new URLSearchParams(requests[0]?.search).get("$top")).toBe("10");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    reset();
    enqueue(json(503, { message: "unavailable" }));
    enqueue(json(200, { value: [] }));
    const client = makeClient({ maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listByService(SUB, RG, SERVICE);
    expect(page.value).toEqual([]);
    expect(requests).toHaveLength(2);
  });

  test("surfaces ApiManagementError with status and parsed body", async () => {
    reset();
    enqueue(json(404, { error: { code: "NotFound", message: "Fragment not found" } }));
    const client = makeClient();
    const err = await client.get(SUB, RG, SERVICE, "missing").catch((e: unknown) => e);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Fragment not found");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query values", () => {
    const url = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/x", { subscriptionId: "a b" }, {
      "api-version": "2023-05-01-preview",
      top: undefined,
    });
    expect(url).toBe("https://management.azure.com/subscriptions/a%20b/x?api-version=2023-05-01-preview");
  });

  test("rejects path traversal and non-http protocols", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/x")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("policy_fragment_get handler reaches the SDK client", async () => {
    reset();
    enqueue(json(200, { name: "frag-1" }));
    const client = makeClient();
    const result = await callMcpTool("policy_fragment_get", { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, id: "frag-1" }, client);
    expect(result).toEqual({ name: "frag-1" });
    expect(requests[0]?.path.endsWith("/policyFragments/frag-1")).toBe(true);
  });

  test("policy_fragment_create_or_update forwards the validated body", async () => {
    reset();
    enqueue(json(200, { name: "frag-1" }));
    const client = makeClient();
    const result = await callMcpTool(
      "policy_fragment_create_or_update",
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        id: "frag-1",
        body: { properties: { value: "<policies />", format: "xml" } },
      },
      client
    );
    expect(result).toEqual({ name: "frag-1" });
    expect(requests[0]?.method).toBe("PUT");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({ properties: { value: "<policies />", format: "xml" } });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("policy_fragment_list_by_service");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, extra: true }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const client = makeClient();
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
