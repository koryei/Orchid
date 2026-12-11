import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  createMcpTools,
  type TagResourceCollection,
} from "../src/index";

interface Captured {
  method: string;
  pathname: string;
  search: URLSearchParams;
  authorization: string | null;
  accept: string | null;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let attemptCounter = 0;

const SAMPLE: TagResourceCollection = {
  value: [{ id: "/apis/petstore", name: "petstore", type: "Microsoft.ApiManagement/service/apis" }],
  count: 1,
  nextLink: "https://management.azure.com/next?api-version=2023-03-01-preview",
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        authorization: request.headers.get("authorization"),
        accept: request.headers.get("accept"),
      });
      if (url.pathname.includes("/service/flaky/")) {
        attemptCounter += 1;
        if (attemptCounter < 3) {
          return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
        }
        return Response.json(SAMPLE);
      }
      if (url.pathname.includes("/service/broken/")) {
        return Response.json({ error: { code: "BadRequest" } }, { status: 400 });
      }
      if (url.pathname.includes("/service/garbage/")) {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return Response.json(SAMPLE);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function params(serviceName: string): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} {
  return {
    subscriptionId: "00000000-0000-0000-0000-000000000000",
    resourceGroupName: "rg-orchid",
    serviceName,
  };
}

describe("SDK_ENDPOINTS", () => {
  test("exposes the Api_ListByTags operation with its OpenAPI path", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.operationId).toBe("Api_ListByTags");
    expect(endpoint?.path).toContain("/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags");
  });
});

describe("OrchidClient.apiListByTags", () => {
  test("calls the templated path with query parameters", async () => {
    captured.length = 0;
    const client = new OrchidClient({ baseUrl, token: "secret-token", maxRetries: 0 });
    const result = await client.apiListByTags({
      ...params("apim-orchid"),
      filter: "name eq 'petstore'",
      top: 10,
      skip: 5,
      includeNotTaggedApis: true,
    });

    expect(result.value?.[0]?.name).toBe("petstore");
    const record = captured[0];
    expect(record?.method).toBe("GET");
    expect(record?.pathname).toBe(
      "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/apisByTags"
    );
    expect(record?.search.get("$filter")).toBe("name eq 'petstore'");
    expect(record?.search.get("$top")).toBe("10");
    expect(record?.search.get("$skip")).toBe("5");
    expect(record?.search.get("includeNotTaggedApis")).toBe("true");
    expect(record?.search.get("api-version")).toBe("2023-03-01-preview");
  });

  test("sends the bearer token and JSON accept header", async () => {
    captured.length = 0;
    const client = new OrchidClient({ baseUrl, token: "secret-token", maxRetries: 0 });
    await client.apiListByTags(params("apim-orchid"));
    expect(captured[0]?.authorization).toBe("Bearer secret-token");
    expect(captured[0]?.accept).toBe("application/json");
  });

  test("honours a per-call apiVersion override", async () => {
    captured.length = 0;
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await client.apiListByTags({ ...params("apim-orchid"), apiVersion: "2024-05-01" });
    expect(captured[0]?.search.get("api-version")).toBe("2024-05-01");
    expect(captured[0]?.authorization).toBeNull();
  });

  test("retries retryable statuses and then succeeds", async () => {
    attemptCounter = 0;
    const client = new OrchidClient({ baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const result = await client.apiListByTags(params("flaky"));
    expect(result.count).toBe(1);
    expect(attemptCounter).toBe(3);
  });

  test("throws ApiError with the status for a 400 response", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.apiListByTags(params("broken"))).rejects.toBeInstanceOf(ApiError);
    await expect(client.apiListByTags(params("broken"))).rejects.toMatchObject({ status: 400 });
  });

  test("throws ApiError for a malformed JSON success body", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.apiListByTags(params("garbage"))).rejects.toThrow("Malformed JSON response");
  });

  test("buildUrl keeps the configured origin and rejects non-HTTP protocols", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/subscriptions/x").origin).toBe("https://management.azure.com");
    const insecure = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => insecure.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(SDK_ENDPOINTS[0]?.path);
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(tool?.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...params("apim"), extra: true }).success).toBe(false);
  });

  test("handler executes the SDK call and returns text content", async () => {
    captured.length = 0;
    const tools = createMcpTools(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const result = await tools[0]?.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "apim-mcp",
    });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.type).toBe("text");
    expect(result?.content[0]?.text).toContain("petstore");
    expect(captured[0]?.pathname).toContain("/service/apim-mcp/apisByTags");
  });

  test("handler reports validation errors without throwing", async () => {
    const result = await MCP_TOOLS[0]?.handler({ subscriptionId: "" });
    expect(result?.isError).toBe(true);
    expect((result?.content[0]?.text.length ?? 0) > 0).toBe(true);
  });

  test("server dispatches by name and rejects unknown tools", async () => {
    const mcpServer = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    expect(mcpServer.listTools().length).toBe(1);
    const ok = await mcpServer.callTool("api_list_by_tags", params("apim-server"));
    expect(ok.isError).toBeUndefined();
    const missing = await mcpServer.callTool("nope", {});
    expect(missing.isError).toBe(true);
  });
});
