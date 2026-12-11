import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiManagementSkusResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

const requests: Recorded[] = [];
let responder: (url: URL, call: number) => Response = () => json({ value: [] });
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SKUS_RESULT: ApiManagementSkusResult = {
  value: [
    {
      name: "Developer",
      resourceType: "service",
      tier: "Developer",
      capacity: { minimum: 1, maximum: 1, scaleType: "None" },
      locations: ["westus"],
      apiVersions: ["2023-05-01-preview"],
    },
  ],
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(req) {
      const url = new URL(req.url);
      requests.push({ url: req.url, method: req.method, headers: req.headers });
      return responder(url, requests.length);
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  requests.length = 0;
  responder = () => json({ value: [] });
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("apiManagementSkusList hits the skus path with api-version, Accept and bearer auth", async () => {
    responder = () => json(SKUS_RESULT);
    const client = new OrchidClient({ baseUrl, accessToken: "token-value" });
    const result = await client.apiManagementSkusList({ subscriptionId: "sub-1" });

    expect(result.value[0]?.name).toBe("Developer");
    expect(requests).toHaveLength(1);
    const url = new URL(requests[0]?.url ?? "");
    expect(requests[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.ApiManagement/skus");
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    expect(requests[0]?.headers.get("Accept")).toBe("application/json");
    expect(requests[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("percent-encodes path parameters and honours an explicit apiVersion", async () => {
    responder = () => json({ value: [] });
    const client = createClient({ baseUrl });
    await client.apiManagementSkusList({ subscriptionId: "sub id", apiVersion: "2021-08-01" });

    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.ApiManagement/skus");
    expect(url.searchParams.get("api-version")).toBe("2021-08-01");
    expect(requests[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    responder = (_url, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SKUS_RESULT);
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.apiManagementSkusList({ subscriptionId: "sub" });

    expect(result.value).toHaveLength(1);
    expect(requests).toHaveLength(2);
  });

  test("surfaces ApiError for a non-retryable status without retrying", async () => {
    responder = () => json({ code: 404, message: "missing" }, 404);
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    const error = await client.apiManagementSkusList({ subscriptionId: "sub" }).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: 404, message: "missing" });
    }
    expect(requests).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    responder = () => new Response("{not-json", { status: 200 });
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.apiManagementSkusList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes a strict Zod schema and an executable handler per endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS[0];
    if (!tool) {
      throw new Error("MCP tool missing");
    }
    expect(`${tool.method} ${tool.path}`).toBe(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus"
    );
    expect(typeof tool.inputSchema.safeParse).toBe("function");
    expect(typeof tool.handler).toBe("function");
    expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "sub" }).success).toBe(true);
  });

  test("skus tool handler executes the SDK call and serializes the result", async () => {
    responder = () => json(SKUS_RESULT);
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "api_management_skus_list");
    if (!tool) {
      throw new Error("api_management_skus_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SKUS_RESULT));
    expect(new URL(requests[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ApiManagement/skus"
    );
  });

  test("server.callTool validates input, reports HTTP failures and rejects unknown tools", async () => {
    responder = () => json({ code: 401, message: "unauthorized" }, 401);
    const mcpServer = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));

    const invalid = await mcpServer.callTool("api_management_skus_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const failure = await mcpServer.callTool("api_management_skus_list", { subscriptionId: "sub" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const unknown = await mcpServer.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcpServer.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
