import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OrchestratorVersionProfileListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const ORCHESTRATORS: OrchestratorVersionProfileListResult = {
  id: "/subscriptions/subid1/providers/Microsoft.ContainerService/locations/location1/orchestrators",
  name: "default",
  type: "Microsoft.ContainerService/locations/orchestrators",
  properties: {
    orchestrators: [
      { orchestratorType: "DCOS", orchestratorVersion: "1.10.0" },
      { orchestratorType: "DockerCE", orchestratorVersion: "17.03.*" },
      {
        orchestratorType: "Kubernetes",
        orchestratorVersion: "1.8.1",
        upgrades: [{ orchestratorVersion: "1.8.4" }, { orchestratorVersion: "1.8.2" }],
      },
      {
        default: true,
        orchestratorType: "Kubernetes",
        orchestratorVersion: "1.12.7",
        upgrades: [{ isPreview: false, orchestratorType: "", orchestratorVersion: "1.13.5" }],
      },
      { isPreview: true, orchestratorType: "Kubernetes", orchestratorVersion: "1.14.0" },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrchestrators hits the orchestrators path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrchestrators({ subscriptionId: "subid1", location: "location1" });
    expect(result).toEqual(ORCHESTRATORS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid1/providers/Microsoft.ContainerService/locations/location1/orchestrators"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(url.searchParams.has("resource-type")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path params and forwards resource-type when supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = createClient({ fetch });
    await client.listOrchestrators({
      subscriptionId: "sub id",
      location: "west us",
      resourceType: "managedClusters",
      apiVersion: "2019-04-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ContainerService/locations/west%20us/orchestrators"
    );
    expect(url.searchParams.get("resource-type")).toBe("managedClusters");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("sends the bearer token and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = new OrchidClient({
      fetch,
      accessToken: "token-value",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.listOrchestrators({ subscriptionId: "s", location: "l" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ORCHESTRATORS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOrchestrators({ subscriptionId: "s", location: "l" })).resolves.toEqual(
      ORCHESTRATORS
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listOrchestrators({ subscriptionId: "s", location: "l" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOrchestrators({ subscriptionId: "s", location: "l" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOrchestrators({ subscriptionId: "s", location: "l" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/orchestrators")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => httpClient.listOrchestrators({ subscriptionId: "", location: "l" })).toThrow(
      "Missing required path parameter"
    );
    const { fetch } = mockFetch(() => json(ORCHESTRATORS));
    const crlfClient = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" }, maxRetries: 0 });
    await expect(crlfClient.listOrchestrators({ subscriptionId: "s", location: "l" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.listOrchestrators({ subscriptionId: "s", location: "l" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_orchestrators handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ORCHESTRATORS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_list_orchestrators");
    if (!tool) {
      throw new Error("container_services_list_orchestrators tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1", location: "location1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ORCHESTRATORS));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_services_list_orchestrators", {
      subscriptionId: "s",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("container_services_list_orchestrators", {
      subscriptionId: "s",
      location: "l",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("returns serialized data and errors on unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ORCHESTRATORS)).fetch }));
    const ok = await server.callTool("container_services_list_orchestrators", {
      subscriptionId: "sub",
      location: "westus",
      resourceType: "managedClusters",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ORCHESTRATORS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
