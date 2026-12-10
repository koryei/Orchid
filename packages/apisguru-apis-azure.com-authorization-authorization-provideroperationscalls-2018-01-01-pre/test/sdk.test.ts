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

const providerMetadata = {
  displayName: "Microsoft Authorization",
  id: "/providers/Microsoft.Authorization",
  name: "Microsoft.Authorization",
  operations: [{ name: "Microsoft.Authorization/roleAssignments/read", isDataAction: false }],
  resourceTypes: [{ displayName: "Role Assignments", name: "roleAssignments", operations: [] }],
  type: "Microsoft.Authorization",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.Authorization/providerOperations",
      "GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getProviderOperations hits the collection path with api-version and $expand", async () => {
    const payload = { value: [providerMetadata], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getProviderOperations({
      apiVersion: "2018-01-01-preview",
      expand: "resourceTypes",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Authorization/providerOperations");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
    expect(url.searchParams.get("$expand")).toBe("resourceTypes");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("getProviderOperation encodes the namespace into the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(providerMetadata));
    const client = createClient({ fetch });
    const result = await client.getProviderOperation({
      resourceProviderNamespace: "Microsoft.Authorization",
      apiVersion: "2018-01-01-preview",
    });
    expect(result).toEqual(providerMetadata);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Authorization/providerOperations/Microsoft.Authorization"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
    expect(url.searchParams.has("$expand")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("uses the client apiVersion default and an async token provider", async () => {
    const { fetch, calls } = mockFetch(() => json(providerMetadata));
    const client = new OrchidClient({
      fetch,
      apiVersion: "2018-01-01-preview",
      getAccessToken: async () => "async-token",
    });
    await client.getProviderOperation({ resourceProviderNamespace: "Microsoft.Compute", apiVersion: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(providerMetadata)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getProviderOperation({ resourceProviderNamespace: "Microsoft.Network", apiVersion: "2018-01-01-preview" })
    ).resolves.toEqual(providerMetadata);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getProviderOperations({ apiVersion: "2018-01-01-preview" })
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
    await expect(client.getProviderOperations({ apiVersion: "2018-01-01-preview" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getProviderOperations({ apiVersion: "2018-01-01-preview" })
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
      client.getProviderOperations({ apiVersion: "2018-01-01-preview" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(providerMetadata));
    const client = new OrchidClient({ fetch });
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      client.getProviderOperation({
        resourceProviderNamespace: "../secrets",
        apiVersion: "2018-01-01-preview",
      })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Authorization/providerOperations",
      "GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("provider_operations_metadata_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(providerMetadata));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "provider_operations_metadata_get");
    if (!tool) {
      throw new Error("provider_operations_metadata_get tool missing");
    }
    const result = await tool.handler({
      resourceProviderNamespace: "Microsoft.Authorization",
      apiVersion: "2018-01-01-preview",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(providerMetadata));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Authorization/providerOperations/Microsoft.Authorization"
    );
  });

  test("provider_operations_metadata_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("provider_operations_metadata_list", { apiVersion: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("provider_operations_metadata_list", {
      apiVersion: "2018-01-01-preview",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
