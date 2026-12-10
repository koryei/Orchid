import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkServicesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://networkservices.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /v1beta1/{parent}/meshes");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkServicesClient", () => {
  test("meshesList encodes the parent path and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ meshes: [], nextPageToken: "n" }));
    const client = new NetworkServicesClient({ fetch });
    const result = await client.meshesList("projects/p/locations/global", { pageSize: 5, pageToken: "t" });
    expect(result).toEqual({ meshes: [], nextPageToken: "n" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/global/meshes");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createGateway sends a JSON body and query id", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = createClient({ fetch, accessToken: "token-abc", apiKey: "key-1" });
    const created = await client.gatewaysCreate(
      "projects/p/locations/global",
      { name: "gw", ports: [80] },
      { gatewayId: "gw" }
    );
    expect(created).toEqual({ name: "operations/1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("gatewayId")).toBe("gw");
    expect(url.searchParams.get("key")).toBe("key-1");
    expect(url.searchParams.get("access_token")).toBe("token-abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "gw", ports: [80] });
  });

  test("tlsRoutesDelete and tlsRoutesGet target the resource name", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "operations/2" }) : json({ name: "the-route" })
    );
    const client = new NetworkServicesClient({ fetch });
    await client.tlsRoutesDelete("projects/p/locations/global/tlsRoutes/r", { requestId: "uuid-1" });
    const got = await client.tlsRoutesGet("projects/p/locations/global/tlsRoutes/r");
    expect(got).toEqual({ name: "the-route" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/p/locations/global/tlsRoutes/r");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("requestId")).toBe("uuid-1");
    expect(calls[1]?.method).toBe("GET");
  });

  test("getIamPolicy forwards the requested policy version", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new NetworkServicesClient({ fetch });
    const policy = await client.serviceLbPoliciesGetIamPolicy("projects/p/locations/global/serviceLbPolicies/s", {
      requestedPolicyVersion: 3,
    });
    expect(policy).toEqual({ version: 3, bindings: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/global/serviceLbPolicies/s:getIamPolicy");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ meshes: [] })
    );
    const client = new NetworkServicesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.meshesList("projects/p/locations/global")).resolves.toEqual({ meshes: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new NetworkServicesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.gatewaysList("projects/p/locations/global").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new NetworkServicesClient({ fetch, maxRetries: 3 });
    await expect(client.operationsCancel("projects/p/locations/global/operations/1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkServicesClient({ fetch, maxRetries: 0 });
    await expect(client.meshesList("projects/p/locations/global")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and foreign origins", () => {
    const client = new NetworkServicesClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "x" })).toThrow("Unsupported protocol");
    const https = new NetworkServicesClient();
    expect(() => https.buildUrl("/v1beta1/{name}", {})).toThrow("Missing path parameter name");
    expect(https.buildUrl("/v1beta1/{name}", { name: "projects/p/locations/global/meshes/m" }).pathname).toBe(
      "/v1beta1/projects/p/locations/global/meshes/m"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkServicesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.meshesList("projects/p/locations/global", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_meshes handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ meshes: [{ name: "m1" }] }));
    const tools = createMcpTools(new NetworkServicesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_meshes");
    if (!tool) {
      throw new Error("list_meshes tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/global" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"meshes\":[{\"name\":\"m1\"}]}");
  });

  test("create_mesh handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new NetworkServicesClient({ fetch }));
    const invalid = await server.callTool("create_mesh", { parent: "projects/p/locations/global" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_mesh", {
      parent: "projects/p/locations/global",
      body: { name: "m" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new NetworkServicesClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
