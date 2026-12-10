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

const ORCHESTRATORS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators";

const SAMPLE: OrchestratorVersionProfileListResult = {
  id: "/subscriptions/subid1/providers/Microsoft.ContainerService/locations/location1/orchestrators",
  name: "default",
  type: "Microsoft.ContainerService/locations/orchestrators",
  properties: {
    orchestrators: [
      { orchestratorType: "Kubernetes", orchestratorVersion: "1.12.7", default: true },
      { orchestratorType: "DCOS", orchestratorVersion: "1.10.0" },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${ORCHESTRATORS_PATH}`]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ContainerServices_ListOrchestrators");
  });
});

describe("OrchidClient", () => {
  test("listOrchestrators expands path params and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrchestrators({ subscriptionId: "subid1", location: "eastus" });
    expect(result).toEqual(SAMPLE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid1/providers/Microsoft.ContainerService/locations/eastus/orchestrators"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards resource-type, api-version overrides and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.listOrchestrators({
      subscriptionId: "subid2",
      location: "westus",
      apiVersion: "2020-01-01",
      resourceType: "managedClusters",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("resource-type")).toBe("managedClusters");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("encodes path segments so traversal cannot escape the route", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    await client.listOrchestrators({ subscriptionId: "../admin", location: "a b" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/..%2Fadmin/providers/");
    expect(url.pathname).toContain("/locations/a%20b/orchestrators");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listOrchestrators({ subscriptionId: "subid1", location: "eastus" })
    ).resolves.toEqual(SAMPLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listOrchestrators({ subscriptionId: "subid1", location: "eastus" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listOrchestrators({ subscriptionId: "subid1", location: "eastus" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listOrchestrators({ subscriptionId: "subid1", location: "eastus" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(
      client.listOrchestrators({ subscriptionId: "subid1", location: "eastus" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listOrchestrators(
        { subscriptionId: "subid1", location: "eastus" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/orchestrators")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => ok.buildUrl("/orchestrators")).not.toThrow();
    expect(() =>
      OrchidClient.expandPath(ORCHESTRATORS_PATH, { subscriptionId: "subid1" })
    ).toThrow("Missing path parameter: location");
    expect(() => OrchidClient.expandPath("/x/{id}", { id: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${ORCHESTRATORS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list orchestrators handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_list_orchestrators");
    if (!tool) {
      throw new Error("container_services_list_orchestrators tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1", location: "eastus" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_services_list_orchestrators", { location: "eastus" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_services_list_orchestrators", {
      subscriptionId: "subid1",
      location: "eastus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
