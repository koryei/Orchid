import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

const SPEC_OPERATIONS: readonly string[] = [
  "DELETE /v1/{name}",
  "GET /v1/{name}",
  "PATCH /v1/{name}",
  "GET /v1/{name}/locations",
  "POST /v1/{name}:resolve",
  "GET /v1/{parent}/endpoints",
  "POST /v1/{parent}/endpoints",
  "GET /v1/{parent}/namespaces",
  "POST /v1/{parent}/namespaces",
  "GET /v1/{parent}/services",
  "POST /v1/{parent}/services",
  "POST /v1/{resource}:getIamPolicy",
  "POST /v1/{resource}:setIamPolicy",
  "POST /v1/{resource}:testIamPermissions",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([...SPEC_OPERATIONS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("servicedirectory."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listServices issues GET /v1/{parent}/services with filter and page token", async () => {
    const payload = {
      services: [{ name: "projects/p/locations/l/namespaces/n/services/s" }],
      nextPageToken: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listServices("projects/p/locations/l/namespaces/n", {
      filter: "annotations.owner=sd",
      pageSize: 10,
      pageToken: "token",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://servicedirectory.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/namespaces/n/services");
    expect(url.searchParams.get("filter")).toBe("annotations.owner=sd");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createEndpoint posts the endpoint body with endpointId query", async () => {
    const created = { name: "projects/p/locations/l/namespaces/n/services/s/endpoints/e", port: 8080 };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const result = await client.createEndpoint(
      "projects/p/locations/l/namespaces/n/services/s",
      { address: "10.0.0.1", port: 8080 },
      "e"
    );
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/namespaces/n/services/s/endpoints");
    expect(url.searchParams.get("endpointId")).toBe("e");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ address: "10.0.0.1", port: 8080 });
  });

  test("getEndpoint, updateEndpoint and deleteEndpoint share the /v1/{name} path", async () => {
    const name = "projects/p/locations/l/namespaces/n/services/s/endpoints/e";
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? json({}) : json({ name, address: "10.0.0.2", port: 443 })
    );
    const client = new OrchidClient({ fetch });
    await client.getEndpoint(name);
    await client.updateEndpoint(name, { address: "10.0.0.2" }, "address");
    const deleted = await client.deleteEndpoint(name);
    expect(deleted).toEqual({});
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "DELETE"]);
    expect(calls.every((call) => new URL(call.url).pathname === `/v1/${name}`)).toBe(true);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("updateMask")).toBe("address");
  });

  test("resolveService posts a body and listLocations forwards the filter", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":resolve")
        ? json({ service: { name: "svc" } })
        : json({ locations: [{ locationId: "us-east1" }], nextPageToken: "" })
    );
    const client = new OrchidClient({ fetch });
    const resolved = await client.resolveService("projects/p/locations/l/namespaces/n/services/s", {
      maxEndpoints: 5,
      endpointFilter: "port>8080",
    });
    expect(resolved.service?.name).toBe("svc");
    const locations = await client.listLocations("projects/p", { filter: "displayName=tokyo" });
    expect(locations.locations?.[0]?.locationId).toBe("us-east1");
    const resolveUrl = new URL(calls[0]?.url ?? "");
    expect(resolveUrl.pathname).toBe("/v1/projects/p/locations/l/namespaces/n/services/s:resolve");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ maxEndpoints: 5, endpointFilter: "port>8080" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("filter")).toBe("displayName=tokyo");
  });

  test("IAM helpers post the expected bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3
        ? json({ permissions: ["servicedirectory.services.get"] })
        : json({ version: 3, bindings: [] })
    );
    const client = new OrchidClient({ fetch });
    const resource = "projects/p/locations/l/namespaces/n/services/s";
    const policy = await client.getIamPolicy(resource, { options: { requestedPolicyVersion: 3 } });
    expect(policy.version).toBe(3);
    await client.setIamPolicy(resource, { policy: { version: 3 } });
    const tested = await client.testIamPermissions(resource, {
      permissions: ["servicedirectory.services.get"],
    });
    expect(tested).toEqual({ permissions: ["servicedirectory.services.get"] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${resource}:getIamPolicy`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ options: { requestedPolicyVersion: 3 } });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${resource}:setIamPolicy`);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      permissions: ["servicedirectory.services.get"],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServices("projects/p")).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEndpoint("projects/p").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listNamespaces("projects/p")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEndpoint("projects/p")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEndpoint("projects/p", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/name")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injecting = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injecting.getEndpoint("projects/p")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("fillPath encodes segments and blocks traversal", () => {
    expect(fillPath("/v1/{name}", { name: "projects/p locations/x?y" })).toBe(
      "/v1/projects/p%20locations/x%3Fy"
    );
    expect(() => fillPath("/v1/{name}", { name: "projects/../secret" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => fillPath("/v1/{name}", { name: "" })).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([...SPEC_OPERATIONS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_services handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ services: [{ name: "svc-a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_services");
    if (!tool) {
      throw new Error("list_services tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l/namespaces/n" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"services\":[{\"name\":\"svc-a\"}]}");
  });

  test("resolve_service validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("resolve_service", { name: "svc", maxEndpoints: 500 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("resolve_service", { name: "svc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("set_iam_policy requires a policy object", async () => {
    const { fetch } = mockFetch(() => json({ version: 3 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("set_iam_policy", { resource: "projects/p" });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("set_iam_policy", {
      resource: "projects/p",
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("{\"version\":3}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
