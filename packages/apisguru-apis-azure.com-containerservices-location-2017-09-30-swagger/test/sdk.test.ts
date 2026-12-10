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
      {
        default: false,
        orchestratorType: "DCOS",
        orchestratorVersion: "1.10.0",
        upgrades: [],
      },
      {
        default: true,
        orchestratorType: "Kubernetes",
        orchestratorVersion: "1.7.9",
        upgrades: [{ orchestratorType: "Kubernetes", orchestratorVersion: "1.8.1" }],
      },
    ],
  },
};

const ORCHESTRATORS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "GET",
        path: ORCHESTRATORS_PATH,
        operationId: "ContainerServices_ListOrchestrators",
      },
    ]);
  });
});

describe("OrchidClient", () => {
  test("containerServicesListOrchestrators hits the orchestrators path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = new OrchidClient({ fetch });
    const result = await client.containerServicesListOrchestrators({
      subscriptionId: "subid1",
      location: "location1",
    });
    expect(result).toEqual(ORCHESTRATORS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid1/providers/Microsoft.ContainerService/locations/location1/orchestrators"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-09-30");
    expect(url.searchParams.has("resource-type")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path params, forwards resource-type and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.containerServicesListOrchestrators({
      subscriptionId: "sub id",
      location: "west us",
      resourceType: "managedClusters",
      apiVersion: "2017-09-30",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ContainerService/locations/west%20us/orchestrators"
    );
    expect(url.searchParams.get("resource-type")).toBe("managedClusters");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ORCHESTRATORS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.containerServicesListOrchestrators({
      subscriptionId: "s",
      location: "l",
    });
    expect(result).toEqual(ORCHESTRATORS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .containerServicesListOrchestrators({ subscriptionId: "s", location: "l" })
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
    await expect(
      client.containerServicesListOrchestrators({ subscriptionId: "s", location: "l" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.containerServicesListOrchestrators({ subscriptionId: "s", location: "l" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(ORCHESTRATORS_PATH)).toThrow("Unsupported protocol");
    expect(() =>
      client.containerServicesListOrchestrators({ subscriptionId: "", location: "l" })
    ).toThrow("Missing required path parameter");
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
      client.containerServicesListOrchestrators(
        { subscriptionId: "s", location: "l" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    for (const tool of MCP_TOOLS) {
      expect(`${tool.method} ${tool.path}`).toBe(`GET ${ORCHESTRATORS_PATH}`);
      expect(tool.operationId).toBe("ContainerServices_ListOrchestrators");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ subscriptionId: "s", location: "l" }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ subscriptionId: "s", location: "l", extra: 1 }).success).toBe(
        false
      );
    }
  });

  test("container_services_list_orchestrators handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_list_orchestrators");
    if (!tool) {
      throw new Error("container_services_list_orchestrators tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1", location: "location1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ORCHESTRATORS));
    expect(calls).toHaveLength(1);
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

  test("lists tools and errors on unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ORCHESTRATORS)).fetch }));
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("container_services_list_orchestrators");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
