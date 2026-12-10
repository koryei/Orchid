import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GameServicesClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | null;
  authorization: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS lists all 8 v1beta operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(
      [
        "DELETE /v1beta/{name}",
        "GET /v1beta/{name}",
        "GET /v1beta/{name}/locations",
        "GET /v1beta/{name}/operations",
        "POST /v1beta/{name}:cancel",
        "GET /v1beta/{resource}:getIamPolicy",
        "POST /v1beta/{resource}:setIamPolicy",
        "POST /v1beta/{resource}:testIamPermissions",
      ].sort()
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("gameservices_get_operation")?.path).toBe("/v1beta/{name}");
  });
});

describe("GameServicesClient", () => {
  test("getOperation encodes the resource name and system query params", async () => {
    const mock = makeFetch([jsonResponse({ name: "projects/p/locations/l/operations/op", done: true })]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-1" });
    const result = await client.getOperation({
      name: "projects/p/locations/l/operations/op",
      system: { prettyPrint: false, alt: "json" },
    });

    expect(result.done).toBe(true);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer token-1");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://gameservices.googleapis.com");
    expect(url.pathname).toBe("/v1beta/projects/p/locations/l/operations/op");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("listLocations forwards filter, page size and page token", async () => {
    const mock = makeFetch([
      jsonResponse({
        locations: [{ name: "projects/p/locations/us-central1", locationId: "us-central1", displayName: "Iowa" }],
        nextPageToken: "next",
      }),
    ]);
    const client = new GameServicesClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listLocations({
      name: "projects/p",
      filter: "displayName=tokyo",
      includeUnrevealedLocations: true,
      pageSize: 25,
      pageToken: "cursor-1",
    });

    expect(result.locations?.[0]?.locationId).toBe("us-central1");
    expect(result.nextPageToken).toBe("next");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("includeUnrevealedLocations")).toBe("true");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor-1");
  });

  test("cancelOperation posts an empty JSON body", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.cancelOperation({ name: "projects/p/locations/l/operations/op" });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/v1beta/projects/p/locations/l/operations/op:cancel");
    expect(call?.body).toBe("{}");
  });

  test("setIamPolicy serializes the policy payload", async () => {
    const mock = makeFetch([jsonResponse({ version: 3, etag: "abc" })]);
    const client = createClient({ fetch: mock.fetch });
    const policy = await client.setIamPolicy({
      resource: "projects/p/locations/l/gameServerDeployments/d",
      body: {
        policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
        updateMask: "bindings,etag",
      },
    });

    expect(policy.version).toBe(3);
    expect(policy.etag).toBe("abc");
    const call = mock.calls[0];
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/v1beta/projects/p/locations/l/gameServerDeployments/d:setIamPolicy"
    );
    const sent = JSON.parse(call?.body ?? "{}");
    expect(sent.updateMask).toBe("bindings,etag");
    expect(sent.policy.bindings[0].role).toBe("roles/viewer");
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const mock = makeFetch([jsonResponse({ version: 1, bindings: [{ role: "roles/owner" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getIamPolicy({
      resource: "projects/p/locations/l/gameServerDeployments/d",
      requestedPolicyVersion: 3,
    });

    expect(result.bindings?.[0]?.role).toBe("roles/owner");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/locations/l/gameServerDeployments/d:getIamPolicy");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries a 429 response using Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ name: "operations/op", done: true }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getOperation({ name: "operations/op" });

    expect(result.done).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ operations: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listOperations({ name: "projects/p" });

    expect(result.operations).toEqual([]);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 404, message: "not found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.deleteOperation({ name: "operations/missing" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getOperation({ name: "operations/op" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal and CRLF in resource names", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getOperation({ name: "projects/p/../secret" })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getOperation({ name: "projects/p\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("aborts the request when the caller signal is aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const seen: string[] = [];
    const impl = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      seen.push(String(init?.signal?.aborted));
      return jsonResponse({ name: "operations/op" });
    };
    const client = createClient({
      fetch: impl as typeof globalThis.fetch,
      maxRetries: 0,
    });

    await client.getOperation({ name: "operations/op", signal: controller.signal });
    expect(seen).toEqual(["true"]);
  });
});

describe("MCP tool handlers", () => {
  test("list_operations handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ operations: [{ name: "operations/a" }] })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find(
      (entry) => entry.name === "gameservices_list_operations"
    );
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ name: "projects/p", pageSize: 5 });
    expect(parsed?.success).toBe(true);
    if (!tool || !parsed || !parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual({ operations: [{ name: "operations/a" }] });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/operations");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("set_iam_policy handler posts the policy body", async () => {
    const mock = makeFetch([jsonResponse({ version: 1 })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find(
      (entry) => entry.name === "gameservices_set_iam_policy"
    );
    if (!tool) throw new Error("missing tool");
    const parsed = tool.inputSchema.safeParse({
      resource: "projects/p/locations/l/gameServerDeployments/d",
      body: { policy: { version: 1 } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").policy.version).toBe(1);
  });

  const invalidInputs = [
    ["gameservices_delete_operation", { name: "" }],
    ["gameservices_get_operation", { name: "operations/op", unexpected: true }],
    ["gameservices_get_iam_policy", { resource: "" }],
    ["gameservices_test_iam_permissions", { resource: "r", body: { permissions: "not-an-array" } }],
  ];

  for (const [toolName, invalid] of invalidInputs) {
    test(`${String(toolName)} schema rejects invalid input`, () => {
      const tool = findTool(String(toolName));
      expect(tool).toBeDefined();
      const parsed = tool?.inputSchema.safeParse(invalid);
      expect(parsed?.success).toBe(false);
    });
  }
});
