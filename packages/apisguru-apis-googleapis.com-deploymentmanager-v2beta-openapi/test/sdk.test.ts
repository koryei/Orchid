import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DeploymentManagerClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
  type Json,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://deploymentmanager.test";
const ROOT = "/deploymentmanager/v2beta/projects/p1/global";

describe("SDK endpoint manifest", () => {
  test("declares 32 unique operations covering the spec", () => {
    expect(SDK_ENDPOINTS.length).toBe(32);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(32);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    const methods = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
  });

  test("covers each spec path group at least once", () => {
    const paths = SDK_ENDPOINTS.map((endpoint) => endpoint.path);
    expect(paths.some((p) => p.endsWith("/compositeTypes"))).toBe(true);
    expect(paths.some((p) => p.endsWith("/deployments/{deployment}/manifests"))).toBe(true);
    expect(paths.some((p) => p.endsWith("/deployments/{deployment}/resources/{resource}"))).toBe(true);
    expect(paths.some((p) => p.endsWith("/deployments/{resource}/testIamPermissions"))).toBe(true);
    expect(paths.some((p) => p.endsWith("/typeProviders/{typeProvider}/types/{type}"))).toBe(true);
    expect(paths.some((p) => p.endsWith("/types"))).toBe(true);
  });
});

describe("DeploymentManagerClient", () => {
  test("lists deployments with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ deployments: [{ name: "d1" }], nextPageToken: "t2" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const page = await client.deploymentsList("p1", { maxResults: 5, orderBy: "creationTimestamp desc", pageToken: "t1" });
    expect(page).toEqual({ deployments: [{ name: "d1" }], nextPageToken: "t2" });
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ROOT}/deployments`);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("orderBy")).toBe("creationTimestamp desc");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.has("filter")).toBe(false);
  });

  test("inserts a deployment with create policy, preview flag and JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "operations/op1", status: "PENDING" }) }]);
    const client = new DeploymentManagerClient({ baseUrl: BASE, fetch });
    const body: Json = { name: "d1", description: "demo" };
    const result = await client.deploymentsInsert("p1", body, { createPolicy: "CREATE_OR_ACQUIRE", preview: true });
    expect(result).toEqual({ name: "operations/op1", status: "PENDING" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("createPolicy")).toBe("CREATE_OR_ACQUIRE");
    expect(url.searchParams.get("preview")).toBe("true");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "manifests/m 1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.manifestsGet("p1", "deploy one", "manifest/one")).rejects.toThrow();
    expect(calls.length).toBe(0);
    expect(() => buildUrl(BASE, "/x/{name}", { name: "../admin" })).toThrow();
    await expect(client.manifestsGet("p1", "deploy one", "m1")).resolves.toEqual({ name: "manifests/m 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/deployments/deploy%20one/manifests/m1`);
  });

  test("retries a 503 response and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ name: "op1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const operation = await client.operationsGet("p1", "op1");
    expect(operation).toEqual({ name: "op1" });
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 before retrying", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ types: [] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const result = await client.typesList("p1");
    expect(result).toEqual({ types: [] });
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch, calls } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404 } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.operationsGet("p1", "missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
    expect(calls.length).toBe(1);
  });

  test("sends a bearer token and an api key query parameter", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "policy" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, accessToken: "secret-token", apiKey: "key-123" });
    await client.deploymentsGetIamPolicy("p1", "d1", { optionsRequestedPolicyVersion: 3 });
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ROOT}/deployments/d1/getIamPolicy`);
    expect(url.searchParams.get("key")).toBe("key-123");
    expect(url.searchParams.get("optionsRequestedPolicyVersion")).toBe("3");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList("p1")).rejects.toThrow();
  });

  test("handles composite type CRUD verbs", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: "ct1" }) },
      { body: JSON.stringify({ name: "op-patch" }) },
      { body: JSON.stringify({ name: "op-put" }) },
      { body: JSON.stringify({ name: "op-delete" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.compositeTypesGet("p1", "ct1");
    await client.compositeTypesPatch("p1", "ct1", { name: "ct1" });
    await client.compositeTypesUpdate("p1", "ct1", { name: "ct1" });
    await client.compositeTypesDelete("p1", "ct1");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${ROOT}/compositeTypes/ct1`);
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "manifests/m1", id: "42" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "deploymentmanager_manifests_get",
      { project: "p1", name: "d1", manifest: "m1" },
      context
    );
    expect(result).toEqual({ name: "manifests/m1", id: "42" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/deployments/d1/manifests/m1`);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("deploymentmanager_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("deploymentmanager_operations_get", { project: "", name: "op1" }, context)).rejects.toThrow();
    await expect(
      callTool("deploymentmanager_types_list", { project: "p1", unexpected: 1 }, context)
    ).rejects.toThrow();
  });

  test("posts an IAM body through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ permissions: ["deploymentmanager.deployments.get"] }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "deploymentmanager_deployments_testIamPermissions",
      { project: "p1", name: "d1", body: { permissions: ["deploymentmanager.deployments.get"] } },
      context
    );
    expect(result).toEqual({ permissions: ["deploymentmanager.deployments.get"] });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/deployments/d1/testIamPermissions`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["deploymentmanager.deployments.get"] });
  });
});
