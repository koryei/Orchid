import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SERVICE = "projects/p/locations/l/namespaces/n/services/s";
const ENDPOINT = `${SERVICE}/endpoints/e`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{name}/locations",
      "POST /v1beta1/{name}:resolve",
      "GET /v1beta1/{parent}/endpoints",
      "POST /v1beta1/{parent}/endpoints",
      "GET /v1beta1/{parent}/namespaces",
      "POST /v1beta1/{parent}/namespaces",
      "GET /v1beta1/{parent}/services",
      "POST /v1beta1/{parent}/services",
      "POST /v1beta1/{resource}:getIamPolicy",
      "POST /v1beta1/{resource}:setIamPolicy",
      "POST /v1beta1/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEndpoint encodes the resource name and keeps path separators", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENDPOINT, port: 80 }));
    const client = new OrchidClient({ fetch });
    const endpoint = await client.getEndpoint({ name: ENDPOINT, prettyPrint: true });
    expect(endpoint).toEqual({ name: ENDPOINT, port: 80 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://servicedirectory.googleapis.com");
    expect(url.pathname).toBe(`/v1beta1/${ENDPOINT}`);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listEndpoints forwards paging and filter parameters", async () => {
    const payload = { endpoints: [{ name: ENDPOINT }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.listEndpoints({
      parent: SERVICE,
      filter: "port>8080",
      orderBy: "name",
      pageSize: 10,
      pageToken: "tok",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${SERVICE}/endpoints`);
    expect(url.searchParams.get("filter")).toBe("port>8080");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("createService posts a JSON body and endpoint id", async () => {
    const created = { name: SERVICE, metadata: { owner: "sd" } };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = new OrchidClient({ fetch, bearerToken: "token-123" });
    const service = await client.createService({
      parent: "projects/p/locations/l/namespaces/n",
      serviceId: "s",
      body: { name: SERVICE, metadata: { owner: "sd" } },
    });
    expect(service).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/l/namespaces/n/services");
    expect(url.searchParams.get("serviceId")).toBe("s");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: SERVICE,
      metadata: { owner: "sd" },
    });
  });

  test("resolveService posts the resolve request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ service: { name: SERVICE } }));
    const client = new OrchidClient({ fetch });
    const response = await client.resolveService({
      name: SERVICE,
      body: { endpointFilter: "port>8080", maxEndpoints: 5 },
    });
    expect(response).toEqual({ service: { name: SERVICE } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${SERVICE}:resolve`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ endpointFilter: "port>8080", maxEndpoints: 5 });
  });

  test("deleteEndpoint uses DELETE and returns the empty payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteEndpoint({ name: ENDPOINT });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("updateEndpoint sends PATCH with updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENDPOINT }));
    const client = new OrchidClient({ fetch });
    await client.updateEndpoint({ name: ENDPOINT, updateMask: "address,port", body: { port: 443 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("address,port");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ port: 443 });
  });

  test("getIamPolicy and testIamPermissions hit their custom verbs", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":getIamPolicy") ? json({ version: 3 }) : json({ permissions: ["a"] })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getIamPolicy({ resource: SERVICE })).resolves.toEqual({ version: 3 });
    await expect(
      client.testIamPermissions({ resource: SERVICE, body: { permissions: ["a"] } })
    ).resolves.toEqual({ permissions: ["a"] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${SERVICE}:getIamPolicy`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1beta1/${SERVICE}:testIamPermissions`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations({ name: "projects/p" })).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNamespaces({ parent: "projects/p" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listServices({ parent: SERVICE })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listEndpoints({ parent: SERVICE })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEndpoint({ name: ENDPOINT }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(safe.buildUrl("/v1beta1/x").toString()).toBe("https://example.test/api/v1beta1/x");
    expect(() => safe.getEndpoint({ name: "" })).toThrow("Missing required path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_locations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ locations: [{ locationId: "us-east1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_locations");
    if (!tool) {
      throw new Error("list_locations tool missing");
    }
    const result = await tool.handler({ name: "projects/p" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"locations":[{"locationId":"us-east1"}]}');
  });

  test("create_endpoint handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_endpoint", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_endpoint", { parent: SERVICE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler issues exactly one HTTP request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const inputs: Record<string, unknown> = {
      delete_endpoint: { name: ENDPOINT },
      get_endpoint: { name: ENDPOINT },
      update_endpoint: { name: ENDPOINT },
      list_locations: { name: "projects/p" },
      resolve_service: { name: SERVICE },
      list_endpoints: { parent: SERVICE },
      create_endpoint: { parent: SERVICE },
      list_namespaces: { parent: "projects/p/locations/l" },
      create_namespace: { parent: "projects/p/locations/l" },
      list_services: { parent: "projects/p/locations/l/namespaces/n" },
      create_service: { parent: "projects/p/locations/l/namespaces/n" },
      get_iam_policy: { resource: SERVICE },
      set_iam_policy: { resource: SERVICE },
      test_iam_permissions: { resource: SERVICE },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(tools.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});
