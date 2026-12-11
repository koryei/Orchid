import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
} from "../src/index";

interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly authorization: string | null;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let requestCount = 0;

const POLICY_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/policyDescriptions";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      requestCount += 1;
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("Authorization"),
      });

      if (url.pathname === POLICY_PATH) {
        if (url.searchParams.get("api-version") === "boom") {
          return new Response(JSON.stringify({ error: { message: "boom" } }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.searchParams.get("api-version") === "flaky" && requestCount < 3) {
          return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
        }
        if (url.searchParams.get("api-version") === "broken") {
          return new Response("{not json", {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            value: [
              { scope: url.searchParams.get("scope") ?? "Tenant", description: "Rate limit policy" },
              { scope: "Api", description: "CORS policy" },
            ],
            count: 2,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify({ error: { message: "not found" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    accessToken: "test-token",
    maxRetries: 2,
    baseDelayMs: 1,
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("declares 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions"
    );
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PolicyDescription_ListByService");
  });
});

describe("OrchidClient.listPolicyDescriptions", () => {
  test("calls the templated path with encoded segments and query parameters", async () => {
    const client = makeClient();
    const result = await client.listPolicyDescriptions({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      scope: "Api",
    });

    expect(result.count).toBe(2);
    expect(result.value).toHaveLength(2);

    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe(POLICY_PATH);
    expect(last?.search).toContain("scope=Api");
    expect(last?.search).toContain("api-version=2023-05-01-preview");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("retries 429 responses until the server succeeds", async () => {
    const client = makeClient();
    const result = await client.listPolicyDescriptions({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      apiVersion: "flaky",
    });
    expect(result.value.length).toBeGreaterThan(0);
  });

  test("throws ApiError carrying the HTTP status for error responses", async () => {
    const client = makeClient();
    const failing = client.listPolicyDescriptions({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      apiVersion: "boom",
    });
    await expect(failing).rejects.toBeInstanceOf(ApiError);
    try {
      await failing;
    } catch (error) {
      expect(error instanceof ApiError ? error.status : 0).toBe(400);
    }
  });

  test("rejects malformed JSON payloads", async () => {
    const client = makeClient();
    await expect(
      client.listPolicyDescriptions({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        apiVersion: "broken",
      })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("blocks header values containing CRLF", async () => {
    const client = makeClient({ headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(
      client.listPolicyDescriptions({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
      })
    ).rejects.toThrow(/CRLF/);
  });

  test("buildUrl rejects unsupported protocols", () => {
    const client = makeClient({ baseUrl: "ftp://example.com" });
    expect(() => client.buildUrl("/x")).toThrow(/Unsupported protocol/);
  });
});

describe("MCP tools", () => {
  test("expose a Zod inputSchema and handler for every endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(SDK_ENDPOINTS[0]?.path);
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
    }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1" }).success).toBe(false);
  });

  test("handler executes the SDK call against the mock server", async () => {
    const serverInstance = createMcpServer(makeClient());
    const result = await serverInstance.callTool("policy_description_list_by_service", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      scope: "Tenant",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Rate limit policy");
  });

  test("handler reports errors for invalid input and unknown tools", async () => {
    const serverInstance = createMcpServer(makeClient());
    const invalid = await serverInstance.callTool("policy_description_list_by_service", {});
    expect(invalid.isError).toBe(true);

    const unknown = await serverInstance.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);

    const failing = await serverInstance.callTool("policy_description_list_by_service", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      apiVersion: "boom",
    });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]?.text).toContain("400");
  });

  test("listTools mirrors the tool catalogue", () => {
    const serverInstance = createMcpServer(makeClient());
    const listed = serverInstance.listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    expect(listed[0]?.name).toBe("policy_description_list_by_service");
  });
});
