import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  authorization: string | null;
  accept: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failuresLeft = 0;

const sample = {
  value: [
    {
      category: "Azure Storage",
      endpoints: [{ domainName: "blob.core.windows.net", endpointDetails: [{ port: 443, region: "westus" }] }],
    },
  ],
  nextLink: undefined,
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        url: url.toString(),
        method: request.method,
        authorization: request.headers.get("authorization"),
        accept: request.headers.get("accept"),
      });
      if (url.pathname.includes("throttled")) {
        if (failuresLeft > 0) {
          failuresLeft -= 1;
          return new Response(JSON.stringify({ error: { message: "slow down" } }), {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "0" },
          });
        }
      }
      if (url.pathname.includes("broken")) {
        return new Response(JSON.stringify({ error: { code: "NotFound", message: "missing" } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname.includes("garbage")) {
        return new Response("{not-json", { status: 200 });
      }
      return new Response(JSON.stringify(sample), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const params = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists outbound dependencies and sends auth plus api-version", async () => {
    recorded.length = 0;
    const client = new OrchidClient({ baseUrl, accessToken: "token-1" });
    const result = await client.listOutboundNetworkDependencies(params);
    expect(result.value).toHaveLength(1);
    expect(result.value[0]?.category).toBe("Azure Storage");
    expect(recorded).toHaveLength(1);
    const url = new URL(recorded[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/outboundNetworkDependenciesEndpoints"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.authorization).toBe("Bearer token-1");
    expect(recorded[0]?.accept).toBe("application/json");
  });

  test("honours a per-call api version override", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl });
    await client.listOutboundNetworkDependencies(params, { apiVersion: "2024-01-01" });
    const url = new URL(recorded[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2024-01-01");
    expect(recorded[0]?.authorization).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    recorded.length = 0;
    failuresLeft = 1;
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listOutboundNetworkDependencies({
      ...params,
      serviceName: "throttled",
    });
    expect(result.value).toHaveLength(1);
    expect(recorded).toHaveLength(2);
    failuresLeft = 0;
  });

  test("surfaces ApiError with the ARM error body on 404", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client
      .listOutboundNetworkDependencies({ ...params, serviceName: "broken" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound", message: "missing" } });
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(
      client.listOutboundNetworkDependencies({ ...params, serviceName: "garbage" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({
      baseUrl,
      maxRetries: 0,
      fetch: (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
          controller.abort();
        }),
    });
    await expect(client.listOutboundNetworkDependencies(params, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects path segments that attempt traversal", () => {
    const client = new OrchidClient({ baseUrl });
    expect(() => client.outboundDependenciesPath({ ...params, serviceName: "../other" })).toThrow(
      "Invalid serviceName"
    );
    expect(() => client.buildUrl("/outbound", {})).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "list_outbound_network_dependencies");
    if (!tool) {
      throw new Error("list_outbound_network_dependencies tool missing");
    }
    const result = await tool.handler(params);
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { value: unknown[] };
    expect(parsed.value).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const server2 = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await server2.callTool("list_outbound_network_dependencies", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server2.callTool("list_outbound_network_dependencies", {
      ...params,
      serviceName: "broken",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server3 = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server3.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server3.listTools()).toHaveLength(1);
  });
});
