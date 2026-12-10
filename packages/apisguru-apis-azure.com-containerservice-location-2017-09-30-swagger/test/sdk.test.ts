import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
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

const ORCHESTRATORS_PAYLOAD = {
  id: "/subscriptions/subid1/providers/Microsoft.ContainerService/locations/location1/orchestrators",
  name: "default",
  type: "Microsoft.ContainerService/locations/orchestrators",
  properties: {
    orchestrators: [
      { orchestratorType: "DCOS", orchestratorVersion: "1.10.0" },
      {
        default: true,
        orchestratorType: "Kubernetes",
        orchestratorVersion: "1.7.9",
        upgrades: [{ orchestratorVersion: "1.8.1" }],
      },
    ],
  },
};

const ORCHESTRATORS_PATH =
  "/subscriptions/subid1/providers/Microsoft.ContainerService/locations/location1/orchestrators";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators"
    );
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ContainerServices_ListOrchestrators");
  });
});

describe("OrchidClient", () => {
  test("listOrchestrators hits the Azure management endpoint and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrchestrators({
      subscriptionId: "subid1",
      location: "location1",
    });
    expect(result).toEqual(ORCHESTRATORS_PAYLOAD);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ORCHESTRATORS_PATH);
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(url.searchParams.get("resource-type")).toBeNull();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards resource-type and a custom api-version, plus bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS_PAYLOAD));
    const client = createClient({ fetch, accessToken: "token-123" });
    await client.listOrchestrators({
      subscriptionId: "subid1",
      location: "location1",
      resourceType: "managedClusters",
      apiVersion: "2017-09-30",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("resource-type")).toBe("managedClusters");
    expect(url.searchParams.get("api-version")).toBe("2017-09-30");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("path parameters are URL-encoded and kept on the configured base", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS_PAYLOAD));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.listOrchestrators({ subscriptionId: "sub id", location: "west europe" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/root/subscriptions/sub%20id/providers/Microsoft.ContainerService/locations/west%20europe/orchestrators"
    );
  });

  test("rejects path traversal segments", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.listOrchestrators({ subscriptionId: "../other", location: "location1" })
    ).toThrow("Invalid path parameter subscriptionId");
    expect(() => client.listOrchestrators({ subscriptionId: "subid1", location: "" })).toThrow(
      "Missing required path parameter: location"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(ORCHESTRATORS_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listOrchestrators({ subscriptionId: "subid1", location: "location1" })
    ).resolves.toEqual(ORCHESTRATORS_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listOrchestrators({ subscriptionId: "subid1", location: "location1" })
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
      client.listOrchestrators({ subscriptionId: "subid1", location: "location1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listOrchestrators({ subscriptionId: "subid1", location: "location1" })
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
        { subscriptionId: "subid1", location: "location1" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    return expect(
      client.listOrchestrators({ subscriptionId: "subid1", location: "location1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(`${tool?.method} ${tool?.path}`).toBe(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/locations/{location}/orchestrators"
    );
    expect(tool?.operationId).toBe("ContainerServices_ListOrchestrators");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "subid1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "subid1", location: "location1" }).success).toBe(
      true
    );
  });

  test("list_orchestrators handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ORCHESTRATORS_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_orchestrators");
    if (!tool) {
      throw new Error("list_orchestrators tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1", location: "location1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(ORCHESTRATORS_PAYLOAD);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ORCHESTRATORS_PATH);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_orchestrators", { subscriptionId: "subid1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_orchestrators", {
      subscriptionId: "subid1",
      location: "location1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("list_orchestrators");
    expect(server.name).toBe(
      "apisguru-apis-azure.com-containerservice-location-2017-09-30-swagger"
    );
  });
});
