import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
      url: url.toString(),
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

const OPERATIONS_NAME = "projects/p1/locations/global/operations/op-1";
const TEST_NAME = "projects/p1/locations/global/connectivityTests/t1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/locations");
    expect(keys).toContain("GET /v1/{name}/operations");
    expect(keys).toContain("POST /v1/{name}:cancel");
    expect(keys).toContain("POST /v1/{name}:rerun");
    expect(keys).toContain("GET /v1/{parent}/connectivityTests");
    expect(keys).toContain("POST /v1/{parent}/connectivityTests");
    expect(keys).toContain("GET /v1/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation hits GET /v1/{name} and forwards common query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPERATIONS_NAME, done: true }));
    const client = new OrchidClient({ fetch, apiKey: "k-1" });
    const operation = await client.getOperation(OPERATIONS_NAME, { prettyPrint: true, alt: "json" });
    expect(operation.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${OPERATIONS_NAME}`);
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteOperation uses DELETE and sends no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.deleteOperation(OPERATIONS_NAME);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${OPERATIONS_NAME}`);
  });

  test("createConnectivityTest posts JSON with testId and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPERATIONS_NAME }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const parent = "projects/p1/locations/global";
    await client.createConnectivityTest(parent, { description: "probe" }, { testId: "t-1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${parent}/connectivityTests`);
    expect(url.searchParams.get("testId")).toBe("t-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "probe" });
  });

  test("patchConnectivityTest encodes the resource name and forwards updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPERATIONS_NAME }));
    const client = new OrchidClient({ fetch });
    await client.patchConnectivityTest(TEST_NAME, { protocol: "TCP" }, { updateMask: "protocol" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${TEST_NAME}`);
    expect(url.searchParams.get("updateMask")).toBe("protocol");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("listLocations and listOperations paginate via query params", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/locations")
        ? json({ locations: [{ locationId: "global" }] })
        : json({ operations: [{ name: OPERATIONS_NAME }] })
    );
    const client = new OrchidClient({ fetch });
    const locations = await client.listLocations("projects/p1", { pageSize: 5, filter: "displayName=global" });
    expect(locations.locations?.[0]?.locationId).toBe("global");
    const operations = await client.listOperations("projects/p1", { pageToken: "next" });
    expect(operations.operations).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter")).toBe("displayName=global");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("pageToken")).toBe("next");
  });

  test("cancelOperation and rerunConnectivityTest post to custom verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPERATIONS_NAME }));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation(OPERATIONS_NAME, {});
    await client.rerunConnectivityTest(TEST_NAME, {});
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${OPERATIONS_NAME}:cancel`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${TEST_NAME}:rerun`);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("IAM helpers hit their endpoints and decode policies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":getIamPolicy")) return json({ version: 3, etag: "abc" });
      if (url.pathname.endsWith(":setIamPolicy")) return json({ version: 3, etag: "def" });
      return json({ permissions: ["networkmanagement.connectivitytests.get"] });
    });
    const client = new OrchidClient({ fetch });
    const resource = "projects/p1/locations/global/connectivityTests/t1";
    const policy = await client.getIamPolicy(resource, { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
    const updated = await client.setIamPolicy(resource, { policy: { version: 3 } });
    expect(updated.etag).toBe("def");
    const permissions = await client.testIamPermissions(resource, {
      permissions: ["networkmanagement.connectivitytests.get"],
    });
    expect(permissions.permissions).toEqual(["networkmanagement.connectivitytests.get"]);
    expect(calls).toHaveLength(3);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation(OPERATIONS_NAME)).resolves.toEqual({ done: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation(OPERATIONS_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listConnectivityTests("projects/p1/locations/global")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation(OPERATIONS_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation(OPERATIONS_NAME, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "x" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().buildUrl("/v1/{name}")).toThrow("Missing path parameter");
  });

  test("percent-encodes path parameters", () => {
    const url = new OrchidClient().buildUrl("/v1/{name}", { name: "projects/a b/locations/global" });
    expect(url.pathname).toBe("/v1/projects/a%20b/locations/global");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: OPERATIONS_NAME, done: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_get");
    if (!tool) {
      throw new Error("operations_get tool missing");
    }
    const result = await tool.handler({ name: OPERATIONS_NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: OPERATIONS_NAME, done: true });
  });

  test("connectivity_tests_create validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("connectivity_tests_create", { parent: "projects/p1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("connectivity_tests_create", {
      parent: "projects/p1/locations/global",
      body: { description: "probe" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
    expect(server.name).toBe("apisguru-apis-googleapis.com-networkmanagement-v1-openapi");
  });
});
