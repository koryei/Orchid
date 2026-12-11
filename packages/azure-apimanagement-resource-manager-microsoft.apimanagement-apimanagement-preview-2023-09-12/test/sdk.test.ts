import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { ListApisByTagsInput, MCP_TOOLS, createListApisByTagsTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
}

interface MockServer {
  baseUrl: string;
  calls: RecordedCall[];
  queue: Array<{ status: number; body: string; headers: Record<string, string> }>;
}

const SAMPLE_COLLECTION = {
  value: [
    {
      id: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/tags/echo",
      name: "echo",
      type: "Microsoft.ApiManagement/service/tags",
      properties: {
        api: { id: "/apis/echo", name: "echo" },
        tag: { id: "/tags/echo", name: "echo" },
      },
    },
  ],
  count: 1,
  nextLink: "https://management.azure.com/next-page",
};

const servers: Array<ReturnType<typeof Bun.serve>> = [];
let mock: MockServer;

function startMockServer(): MockServer {
  const state: MockServer = { baseUrl: "", calls: [], queue: [] };
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      state.calls.push({
        url: request.url,
        method: request.method,
        authorization: request.headers.get("authorization"),
      });
      const next = state.queue.shift();
      if (!next) {
        return new Response(JSON.stringify({ error: { code: "Unexpected", message: url.pathname } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(next.body, {
        status: next.status,
        headers: { "Content-Type": "application/json", ...next.headers },
      });
    },
  });
  state.baseUrl = `http://127.0.0.1:${server.port}`;
  servers.push(server);
  return state;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): void {
  mock.queue.push({ status, body: JSON.stringify(body), headers });
}

beforeAll(() => {
  mock = startMockServer();
});

beforeEach(() => {
  mock.calls.length = 0;
  mock.queue.length = 0;
});

afterAll(() => {
  for (const server of servers) {
    server.stop(true);
  }
});

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET apisByTags", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags"
    );
    expect(endpoint?.operationId).toBe("Api_ListByTags");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === endpoint?.path);
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("list_apis_by_tags")?.operationId).toBe("Api_ListByTags");
  });
});

describe("ApiManagementClient", () => {
  test("builds the resource path and query parameters against the mock server", async () => {
    json(SAMPLE_COLLECTION);
    const client = createClient({ baseUrl: mock.baseUrl, accessToken: "token-value" });
    const result = await client.listApisByTags({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      filter: "name eq 'echo'",
      top: 10,
      skip: 5,
      includeNotTaggedApis: true,
    });

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("echo");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer token-value");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(mock.baseUrl);
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/apisByTags"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'echo'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("includeNotTaggedApis")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2023-09-01-preview");
  });

  test("encodes path segments so traversal cannot escape the resource path", async () => {
    json(SAMPLE_COLLECTION);
    const client = new ApiManagementClient({ baseUrl: mock.baseUrl });
    await client.listApisByTags({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "../other",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toContain("service/..%2Fother/apisByTags");
    expect(url.pathname.startsWith("/subscriptions/sub/resourceGroups/rg/")).toBe(true);
  });

  test("honours a custom api-version", async () => {
    json(SAMPLE_COLLECTION);
    const client = createClient({ baseUrl: mock.baseUrl, apiVersion: "2021-08-01" });
    await client.listApisByTags({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2021-08-01");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
    json(SAMPLE_COLLECTION);
    const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
    const result = await client.listApisByTags({
      subscriptionId: "s",
      resourceGroupName: "r",
      serviceName: "n",
    });

    expect(result.nextLink).toBe("https://management.azure.com/next-page");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    json({ error: { code: "Unavailable" } }, 503);
    json({ error: { code: "Unavailable" } }, 503);
    json(SAMPLE_COLLECTION);
    const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listApisByTags({
      subscriptionId: "s",
      resourceGroupName: "r",
      serviceName: "n",
    });

    expect(result.value?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    json({ error: { code: "NotFound" } }, 404);
    const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });

    await expect(
      client.listApisByTags({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    mock.queue.push({ status: 200, body: "{not json", headers: {} });
    const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });

    await expect(
      client.listApisByTags({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing subscription id before issuing a request", async () => {
    const client = createClient({ baseUrl: mock.baseUrl });

    await expect(
      client.listApisByTags({ subscriptionId: "", resourceGroupName: "r", serviceName: "n" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_apis_by_tags validates input and calls the SDK client", async () => {
    json(SAMPLE_COLLECTION);
    const tool = createListApisByTagsTool({ baseUrl: mock.baseUrl });
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "r",
      serviceName: "n",
      top: 1,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.[0]?.properties?.tag).toEqual({ id: "/tags/echo", name: "echo" });
    const url = new URL(mock.calls[mock.calls.length - 1]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("list_apis_by_tags schema rejects empty identifiers", () => {
    expect(
      ListApisByTagsInput.safeParse({ subscriptionId: "", resourceGroupName: "r", serviceName: "n" }).success
    ).toBe(false);
  });

  test("list_apis_by_tags schema rejects unknown properties", () => {
    expect(
      ListApisByTagsInput.safeParse({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n", unexpected: 1 })
        .success
    ).toBe(false);
  });
});
