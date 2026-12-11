import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  body: string;
}

const recorded: Recorded[] = [];
let throttledHits = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({ method: request.method, path: url.pathname, search: url.search, body });

      if (url.pathname.endsWith("/throttled")) {
        throttledHits += 1;
        if (throttledHits === 1) {
          return new Response(JSON.stringify({ error: "slow down" }), {
            status: 429,
            headers: { "content-type": "application/json", "retry-after": "0" },
          });
        }
        return new Response(JSON.stringify({ value: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes("/missing")) {
        return new Response(JSON.stringify({ error: "not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/listKeys")) {
        return new Response(JSON.stringify({ key1: "one", key2: "two" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ value: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
}

describe("SDK", () => {
  test("SDK_ENDPOINTS covers every operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(40);
  });

  test("GET operations list is issued with the api-version query parameter", async () => {
    const client = makeClient();
    recorded.length = 0;
    const result = await client.call("Operations_List");
    expect(result).toEqual({ value: [] });
    const first = recorded[0];
    expect(first?.method).toBe("GET");
    expect(first?.path).toBe("/providers/Microsoft.EventGrid/operations");
    expect(first?.search).toContain("api-version=2020-01-01-preview");
  });

  test("path parameters are interpolated and query parameters forwarded", async () => {
    const client = makeClient();
    recorded.length = 0;
    await client.call("Domains_ListByResourceGroup", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg one" },
      query: { $top: 5, $filter: "name eq 'x'" },
    });
    const first = recorded[0];
    expect(first?.path).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%20one/providers/Microsoft.EventGrid/domains"
    );
    expect(first?.search).toContain("%24top=5");
    expect(first?.search).toContain("%24filter=");
  });

  test("POST request is issued and the JSON response is parsed", async () => {
    const client = makeClient();
    recorded.length = 0;
    const keys = await client.call<{ key1: string; key2: string }>("Domains_ListSharedAccessKeys", {
      pathParams: { subscriptionId: "s", resourceGroupName: "rg", domainName: "d" },
    });
    expect(keys.key1).toBe("one");
    expect(keys.key2).toBe("two");
    expect(recorded[0]?.method).toBe("POST");
  });

  test("PUT sends the JSON request body", async () => {
    const client = makeClient();
    recorded.length = 0;
    await client.call("Topics_CreateOrUpdate", {
      pathParams: { subscriptionId: "s", resourceGroupName: "rg", topicName: "t" },
      body: { location: "westus2" },
    });
    expect(recorded[0]?.method).toBe("PUT");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ location: "westus2" });
  });

  test("retries a 429 response and succeeds afterwards", async () => {
    const client = makeClient();
    throttledHits = 0;
    const result = await client.request<{ value: unknown[] }>("GET", "/throttled");
    expect(result).toEqual({ value: [] });
    expect(throttledHits).toBe(2);
  });

  test("non-retryable errors surface as ApiError with the status", async () => {
    const client = makeClient();
    const failure = client.request("GET", "/missing/resource");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
  });

  test("missing path parameters and unknown operation ids are rejected", () => {
    const client = makeClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => client.endpoint("Does_Not_Exist")).toThrow("Unknown operationId");
  });
});

describe("MCP", () => {
  test("MCP_TOOLS exposes one schema-bearing tool per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("tool schema requires every path parameter", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Topics_Get");
    expect(tool).toBeDefined();
    const bad = tool?.inputSchema.safeParse({ subscriptionId: "s" });
    expect(bad?.success).toBe(false);
    const good = tool?.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "rg",
      topicName: "t",
    });
    expect(good?.success).toBe(true);
  });

  test("tool handler executes the request through the SDK", async () => {
    const mcp = createMcpServer(makeClient());
    recorded.length = 0;
    const result = await mcp.callTool("TopicTypes_Get", {
      topicTypeName: "Microsoft.Storage.StorageAccounts",
    });
    expect(result.isError).toBeUndefined();
    expect(recorded[0]?.path).toBe(
      "/providers/Microsoft.EventGrid/topicTypes/Microsoft.Storage.StorageAccounts"
    );
  });

  test("tool handler reports validation and unknown-tool failures", async () => {
    const mcp = createMcpServer(makeClient());
    const invalid = await mcp.callTool("TopicTypes_Get", {});
    expect(invalid.isError).toBe(true);
    const unknown = await mcp.callTool("Nope_Tool", {});
    expect(unknown.isError).toBe(true);
  });
});
