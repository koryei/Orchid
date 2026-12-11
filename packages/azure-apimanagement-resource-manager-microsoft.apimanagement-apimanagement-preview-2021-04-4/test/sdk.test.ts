import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SKUS_PATH,
  callTool,
  createClient,
  listToolDefinitions,
} from "../src/index";

interface MockServer {
  url: string;
  stop: () => void;
  requests: Array<{ path: string; query: string; auth: string | null }>;
  hits: { throttled: number; failed: number };
}

const SKUS_BODY = {
  value: [
    {
      resourceType: "service",
      name: "Developer",
      tier: "Developer",
      size: "Developer",
      family: "ApiManagement",
      kind: "apiManagement",
      capacity: { minimum: 1, maximum: 1, default: 1, scaleType: "Manual" },
      locations: ["westus"],
      apiVersions: ["2021-04-01-preview"],
      costs: [{ meterID: "abc", quantity: 1, extendedUnit: "1/Month" }],
      capabilities: [{ name: "MaxApiCount", value: "50" }],
      restrictions: [{ type: "Location", values: ["westus"], reasonCode: "QuotaId" }],
    },
  ],
  nextLink: undefined,
};

function startServer(): MockServer {
  const requests: MockServer["requests"] = [];
  const hits = { throttled: 0, failed: 0 };
  const server = Bun.serve({
    port: 0,
    fetch(req) {
      const url = new URL(req.url);
      requests.push({ path: url.pathname, query: url.search, auth: req.headers.get("authorization") });
      if (url.pathname.includes("/throttle/")) {
        hits.throttled++;
        if (hits.throttled < 3) {
          return new Response(JSON.stringify({ error: "slow down" }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return Response.json(SKUS_BODY);
      }
      if (url.pathname.includes("/broken/")) {
        hits.failed++;
        return new Response(JSON.stringify({ error: { code: "BadRequest" } }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname.includes("/malformed/")) {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (!url.pathname.endsWith("/skus")) {
        return new Response("missing", { status: 404 });
      }
      return Response.json(SKUS_BODY);
    },
  });
  return { url: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true), requests, hits };
}

let mock: MockServer;

beforeAll(() => {
  mock = startServer();
});

afterAll(() => {
  mock.stop();
});

describe("SDK", () => {
  test("SDK_ENDPOINTS covers the skus list operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({ method: "GET", path: SKUS_PATH, operationId: "ApiManagementSkus_List" });
  });

  test("listSkus hits the real path with api-version and bearer auth", async () => {
    const client = createClient({ baseUrl: mock.url, subscriptionId: "sub-123", token: "tkn" });
    const result = await client.listSkus();
    expect(result.value).toHaveLength(1);
    expect(result.value[0]?.name).toBe("Developer");
    const last = mock.requests[mock.requests.length - 1];
    expect(last?.path).toBe("/subscriptions/sub-123/providers/Microsoft.ApiManagement/skus");
    expect(last?.query).toContain("api-version=2021-04-01-preview");
    expect(last?.auth).toBe("Bearer tkn");
  });

  test("listSkus forwards skipToken as a query parameter", async () => {
    const client = new ApiManagementClient({ baseUrl: mock.url, subscriptionId: "sub-123" });
    await client.listSkus({ skipToken: "page-2" });
    const last = mock.requests[mock.requests.length - 1];
    expect(last?.query).toContain("%24skipToken=page-2");
  });

  test("listSkus retries 429 responses and eventually succeeds", async () => {
    const client = new ApiManagementClient({ baseUrl: `${mock.url}/throttle`, subscriptionId: "sub-123", retryDelayMs: 1 });
    const result = await client.listSkus();
    expect(result.value[0]?.tier).toBe("Developer");
    expect(mock.hits.throttled).toBe(3);
  });

  test("listSkus surfaces ApiError with status and body on 400", async () => {
    const client = new ApiManagementClient({ baseUrl: `${mock.url}/broken`, subscriptionId: "sub-123", maxRetries: 0 });
    let caught: unknown;
    try {
      await client.listSkus();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(400);
    expect(mock.hits.failed).toBe(1);
  });

  test("listSkus returns raw text when the payload is not JSON", async () => {
    const client = new ApiManagementClient({ baseUrl: `${mock.url}/malformed`, subscriptionId: "sub-123", maxRetries: 0 });
    const result = await client.listSkus();
    expect(result as unknown).toBe("{not json");
  });

  test("unsafe subscription ids and foreign nextLinks are rejected", async () => {
    const client = new ApiManagementClient({ baseUrl: mock.url, subscriptionId: "../evil" });
    await expect(client.listSkus()).rejects.toThrow("Unsafe path parameter");
    const safe = new ApiManagementClient({ baseUrl: mock.url, subscriptionId: "sub-123" });
    await expect(safe.listSkusNext("https://evil.example.com/skus")).rejects.toThrow("foreign origin");
  });

  test("listSkusNext follows a same-origin nextLink", async () => {
    const client = new ApiManagementClient({ baseUrl: mock.url, subscriptionId: "sub-123" });
    const result = await client.listSkusNext(`${mock.url}/subscriptions/sub-123/providers/Microsoft.ApiManagement/skus?api-version=2021-04-01-preview&$skipToken=abc`);
    expect(result.value).toHaveLength(1);
  });
});

describe("MCP", () => {
  test("MCP_TOOLS exposes a Zod schema and handler per endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe(SKUS_PATH);
    }
    expect(listToolDefinitions()[0]?.name).toBe("api_management_skus_list");
  });

  test("inputSchema rejects missing subscriptionId", () => {
    const parsed = MCP_TOOLS[0]?.inputSchema.safeParse({});
    expect(parsed?.success).toBe(false);
  });

  test("callTool executes the handler against the mock server", async () => {
    const outcome = await callTool(
      "api_management_skus_list",
      { subscriptionId: "sub-123" },
      { config: { baseUrl: mock.url, token: "tkn" } }
    );
    expect(outcome.isError).toBeUndefined();
    const payload = JSON.parse(outcome.content[0]?.text ?? "{}") as { value: unknown[] };
    expect(payload.value).toHaveLength(1);
  });

  test("callTool reports unknown tools and invalid arguments", async () => {
    const unknown = await callTool("nope", {});
    expect(unknown.isError).toBe(true);
    const invalid = await callTool("api_management_skus_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
  });
});
