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

const BASE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policyDescriptions";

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

const collection = {
  value: [
    { properties: { description: "Tenant policy", scope: 0 } },
    { properties: { description: "API policy", scope: 2 } },
  ],
  count: 2,
};

const pathParams = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPolicyDescriptions expands path params and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    const result = await client.listPolicyDescriptions(pathParams);
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards scope, apiVersion override and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.listPolicyDescriptions({
      ...pathParams,
      scope: "Api",
      apiVersion: "2021-01-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("scope")).toBe("Api");
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("encodes path parameters to block traversal", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    await client.listPolicyDescriptions({ ...pathParams, serviceName: "../evil" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.includes("../evil")).toBe(false);
    expect(url.pathname.includes("..%2Fevil")).toBe(true);
  });

  test("rejects an empty required path parameter", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    await expect(client.listPolicyDescriptions({ ...pathParams, subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyDescriptions(pathParams)).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicyDescriptions(pathParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPolicyDescriptions(pathParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicyDescriptions(pathParams)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.listPolicyDescriptions(pathParams)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.listPolicyDescriptions(pathParams, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols when building URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(BASE_PATH)).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ ...pathParams, unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    }
  });

  test("policy_description_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_description_list_by_service");
    if (!tool) {
      throw new Error("policy_description_list_by_service tool missing");
    }
    const result = await tool.handler({ ...pathParams, scope: "Tenant" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(collection);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_description_list_by_service", {
      subscriptionId: "sub-1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_description_list_by_service", pathParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(collection)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
