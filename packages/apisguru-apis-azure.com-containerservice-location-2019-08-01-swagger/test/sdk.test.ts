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
      { orchestratorType: "Kubernetes", orchestratorVersion: "1.13.5" },
      {
        default: true,
        orchestratorType: "Kubernetes",
        orchestratorVersion: "1.12.7",
        upgrades: [{ isPreview: false, orchestratorVersion: "1.13.5" }],
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrchestrators hits the templated path and decodes the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrchestrators({
      subscriptionId: "subid1",
      location: "location1",
    });
    expect(result).toEqual(ORCHESTRATORS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid1/providers/Microsoft.ContainerService/locations/location1/orchestrators"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(url.searchParams.get("resource-type")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards resource-type, api-version overrides and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = createClient({ fetch, accessToken: "token-value", apiVersion: "2020-01-01" });
    await client.listOrchestrators({
      subscriptionId: "subid1",
      location: "westus",
      resourceType: "managedClusters",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("resource-type")).toBe("managedClusters");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("per-call apiVersion wins over the client default", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listOrchestrators({
      subscriptionId: "s1",
      location: "l1",
      apiVersion: "2019-06-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/api/subscriptions/s1/providers/Microsoft.ContainerService/locations/l1/orchestrators"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ORCHESTRATORS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listOrchestrators({ subscriptionId: "s1", location: "l1" })
    ).resolves.toEqual(ORCHESTRATORS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listOrchestrators({ subscriptionId: "s1", location: "l1" })
      .catch((err: unknown) => err);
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
    await expect(
      client.listOrchestrators({ subscriptionId: "s1", location: "l1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listOrchestrators({ subscriptionId: "s1", location: "l1" })
    ).rejects.toThrow("Malformed JSON response");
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
        { subscriptionId: "s1", location: "l1" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and never escapes the trusted origin", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/orchestrators")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["//evil.test/orchestrators", "/@evil.test/x", "/a/../../evil.test"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.hostname).toBe("management.azure.com");
    }
  });

  test("rejects path parameters containing traversal or separators", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listOrchestrators({ subscriptionId: "..", location: "l1" })
    ).rejects.toThrow("Invalid subscriptionId path parameter");
    await expect(
      client.listOrchestrators({ subscriptionId: "s1", location: "a/b" })
    ).rejects.toThrow("Invalid location path parameter");
    expect(calls).toHaveLength(0);
  });

  test("strips CRLF injection attempts from custom headers", async () => {
    const { fetch } = mockFetch(() => json(ORCHESTRATORS));
    const client = new OrchidClient({ fetch, headers: { "x-custom": "value\r\nx-evil: 1" } });
    await expect(
      client.listOrchestrators({ subscriptionId: "s1", location: "l1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_orchestrators handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_services_list_orchestrators");
    if (!tool) {
      throw new Error("container_services_list_orchestrators tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1", location: "location1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(ORCHESTRATORS);
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_services_list_orchestrators", {
      location: "l1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_services_list_orchestrators", {
      subscriptionId: "s1",
      location: "l1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(ORCHESTRATORS)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
