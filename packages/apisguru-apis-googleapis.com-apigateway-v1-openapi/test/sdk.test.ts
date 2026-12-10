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

const base = "https://apigateway.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(new Set(keys).size).toBe(15);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("apigateway."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listApis encodes the parent path and forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ apis: [{ name: "projects/p/locations/global/apis/a" }] }));
    const client = new OrchidClient({ fetch, accessToken: "client-token" });
    const result = await client.listApis("projects/p/locations/global", { pageSize: 5, filter: "state=ACTIVE" });

    expect(result).toEqual({ apis: [{ name: "projects/p/locations/global/apis/a" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(base);
    expect(url.pathname).toBe("/v1/projects/p/locations/global/apis");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createGateway posts a JSON body with gatewayId and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/global/operations/1" }));
    const client = createClient({ fetch, apiKey: "k-123" });
    await client.createGateway(
      "projects/p/locations/global",
      { displayName: "edge" },
      { gatewayId: "gw-1" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/global/gateways");
    expect(url.searchParams.get("gatewayId")).toBe("gw-1");
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "edge" });
  });

  test("getOperation maps the view parameter and getIamPolicy maps the dotted policy version", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new OrchidClient({ fetch });
    await client.getOperation("projects/p/locations/global/operations/op-1", { view: "FULL" });
    await client.getIamPolicy("projects/p/locations/global/gateways/gw-1", { requestedPolicyVersion: 3 });

    expect(new URL(calls[0]?.url ?? "").searchParams.get("view")).toBe("FULL");
    const policyUrl = new URL(calls[1]?.url ?? "");
    expect(policyUrl.pathname).toBe("/v1/projects/p/locations/global/gateways/gw-1:getIamPolicy");
    expect(policyUrl.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("deleteOperation uses DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteOperation("projects/p/locations/global/operations/op-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/global/operations/op-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/p")).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listGateways("projects/p/locations/global").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.cancelOperation("projects/p/locations/global/operations/op-1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listApis("projects/p/locations/global")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listOperations("projects/p/locations/global", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/apis")).toThrow("Unsupported protocol");
    expect(() => client.expandPath("/v1/{name}/apis", {})).toThrow("Missing required path parameter");
    expect(client.expandPath("/v1/{name}", { name: "projects/p locations" })).toBe("/v1/projects/p%20locations");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_apis handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ apis: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_apis");
    if (!tool) {
      throw new Error("list_apis tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/global" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"apis\":[]}");
  });

  test("set_iam_policy validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("set_iam_policy", { resource: "projects/p" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("set_iam_policy", {
      resource: "projects/p/locations/global/gateways/gw-1",
      body: { policy: {} },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result while all tools are listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
    expect(server.name).toBe("apisguru-apis-googleapis.com-apigateway-v1-openapi");
  });
});
