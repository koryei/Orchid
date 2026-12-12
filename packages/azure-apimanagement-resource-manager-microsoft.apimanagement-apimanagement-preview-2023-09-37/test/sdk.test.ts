import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type RegionListResult,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly pathname: string;
  readonly apiVersion: string | null;
  readonly headers: Headers;
}

const SAMPLE_REGIONS: RegionListResult = {
  count: 2,
  nextLink: "",
  value: [
    { name: "West US", isMasterRegion: true, isDeleted: false },
    { name: "East US", isMasterRegion: false, isDeleted: false },
  ],
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const recorded: Recorded[] = [];
let queue: (() => Response | Promise<Response>)[] = [];
let defaultResponse: () => Response = () => json(SAMPLE_REGIONS);
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        apiVersion: url.searchParams.get("api-version"),
        headers: new Headers(request.headers),
      });
      const next = queue.shift();
      if (next) {
        return next();
      }
      return defaultResponse();
    },
  });
  baseUrl = server.url.toString().replace(/\/$/, "");
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  recorded.length = 0;
  queue = [];
  defaultResponse = () => json(SAMPLE_REGIONS);
});

function clientOptions(overrides: Partial<ClientOptions> = {}): ClientOptions {
  return { baseUrl, subscriptionId: "subid", maxRetries: 0, baseDelayMs: 1, ...overrides };
}

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/regions`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(["Region_ListByService"]);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("regionListByService decodes the list and sends auth headers", async () => {
    const client = new OrchidClient(clientOptions({ accessToken: "token-abc" }));
    const result = await client.regionListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(result).toEqual(SAMPLE_REGIONS);
    expect(recorded).toHaveLength(1);
    const call = recorded[0]!;
    expect(call.method).toBe("GET");
    expect(call.pathname).toBe(`${SERVICE}/regions`);
    expect(call.apiVersion).toBe("2023-09-01-preview");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("encodes path segments and honours an explicit apiVersion", async () => {
    const client = createClient(clientOptions({ subscriptionId: "sub/1" }));
    const result = await client.regionListByService({
      resourceGroupName: "rg one",
      serviceName: "svc",
      apiVersion: "2023-09-01-preview",
    });
    expect(result).toEqual(SAMPLE_REGIONS);
    expect(recorded[0]!.pathname).toBe(
      "/subscriptions/sub%2F1/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/svc/regions"
    );
    expect(recorded[0]!.apiVersion).toBe("2023-09-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    queue = [
      () => json({ message: "slow down" }, 429, { "Retry-After": "0" }),
      () => json(SAMPLE_REGIONS),
    ];
    const client = new OrchidClient(clientOptions({ maxRetries: 2 }));
    const result = await client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(result).toEqual(SAMPLE_REGIONS);
    expect(recorded).toHaveLength(2);
  });

  test("retries 502 responses and returns the eventual success", async () => {
    queue = [() => json({ error: { code: "BadGateway" } }, 502), () => json(SAMPLE_REGIONS)];
    const client = new OrchidClient(clientOptions({ maxRetries: 1 }));
    const result = await client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(result).toEqual(SAMPLE_REGIONS);
    expect(recorded).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    defaultResponse = () => json({ error: { code: "ServiceUnavailable" } }, 503);
    const client = new OrchidClient(clientOptions({ maxRetries: 1 }));
    const error = await client
      .regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(recorded).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    defaultResponse = () => json({ error: { code: "Unauthorized" } }, 401);
    const client = new OrchidClient(clientOptions({ maxRetries: 3 }));
    await expect(
      client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(recorded).toHaveLength(1);
  });

  test("surfaces a network failure after the retry budget", async () => {
    let attempts = 0;
    const client = new OrchidClient(
      clientOptions({
        maxRetries: 1,
        fetch: async () => {
          attempts += 1;
          throw new Error("connection reset");
        },
      })
    );
    await expect(
      client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("connection reset");
    expect(attempts).toBe(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    defaultResponse = () => new Response("{not-json", { status: 200 });
    const client = new OrchidClient(clientOptions());
    await expect(
      client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("handles an empty 200 body and an empty region list", async () => {
    defaultResponse = () => new Response("", { status: 200 });
    const client = new OrchidClient(clientOptions());
    expect(await client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })).toBeUndefined();

    defaultResponse = () => json({ value: [], count: 0 });
    expect(await client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })).toEqual({
      value: [],
      count: 0,
    });
  });

  test("times out a slow response through AbortController", async () => {
    queue = [
      async () => {
        await Bun.sleep(120);
        return json(SAMPLE_REGIONS);
      },
    ];
    const client = new OrchidClient(clientOptions({ timeoutMs: 10 }));
    await expect(
      client.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow();
  });

  test("honours a caller AbortSignal", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient(clientOptions({ maxRetries: 2 }));
    await expect(
      client.regionListByService(
        { resourceGroupName: "rg1", serviceName: "svc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow();
    expect(recorded).toHaveLength(0);
  });

  test("rejects unsupported protocols, empty segments and CRLF header injection", async () => {
    const ftp = new OrchidClient(clientOptions({ baseUrl: "ftp://example.test" }));
    expect(() => ftp.buildUrl("/regions")).toThrow("Unsupported protocol");

    const client = new OrchidClient(clientOptions());
    expect(() => client.resolvePath("/x/{id}", { id: "" })).toThrow("Path parameter must not be empty");

    const injected = new OrchidClient(clientOptions({ headers: { "X-Test": "value\r\nX-Evil: 1" } }));
    await expect(
      injected.regionListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(recorded).toHaveLength(0);
  });

  test("keeps requests on the configured origin and drops empty query values", () => {
    const client = new OrchidClient(clientOptions());
    expect(client.buildUrl("/regions").origin).toBe(new URL(baseUrl).origin);
    const url = client.buildUrl("/regions", { "api-version": "v1", filter: "", page: null, top: 5 });
    expect(url.searchParams.get("api-version")).toBe("v1");
    expect(url.searchParams.has("filter")).toBe(false);
    expect(url.searchParams.has("page")).toBe(false);
    expect(url.searchParams.get("top")).toBe("5");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/regions`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ resourceGroupName: "rg1", serviceName: "" }).success).toBe(
        false
      );
      expect(tool.inputSchema.safeParse({ resourceGroupName: "rg1", serviceName: "-bad-" }).success).toBe(
        false
      );
    }
  });

  test("region_list_by_service handler executes the SDK call", async () => {
    const tools = createMcpTools(new OrchidClient(clientOptions()));
    const tool = tools.find((entry) => entry.name === "region_list_by_service");
    if (!tool) {
      throw new Error("region_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_REGIONS);
    expect(recorded[0]!.pathname).toBe(`${SERVICE}/regions`);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    defaultResponse = () => json({ error: { code: "Unauthorized" } }, 401);
    const serverInstance = createMcpServer(new OrchidClient(clientOptions()));
    const invalid = await serverInstance.callTool("region_list_by_service", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    expect(recorded).toHaveLength(0);
    const failure = await serverInstance.callTool("region_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const serverInstance = createMcpServer(new OrchidClient(clientOptions()));
    const result = await serverInstance.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(serverInstance.listTools()).toHaveLength(1);
    expect(serverInstance.listTools()[0]!.name).toBe("region_list_by_service");
  });

  test("default server metadata mirrors the tool catalogue", () => {
    expect(MCP_SERVER.version).toBe("0.0.1");
    expect(MCP_SERVER.name).toContain("azure-apimanagement");
    expect(MCP_SERVER.listTools().map((tool) => tool.name)).toEqual(
      MCP_TOOLS.map((tool) => tool.name)
    );
    expect(MCP_SERVER.tools).toHaveLength(MCP_TOOLS.length);
  });
});
