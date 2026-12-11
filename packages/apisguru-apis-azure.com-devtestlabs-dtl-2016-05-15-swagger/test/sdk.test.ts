import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, DtlClient, MCP_TOOLS, SDK_ENDPOINTS, createMcpServer } from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failureCount = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body: await request.text(),
      });
      if (url.searchParams.get("probe") === "missing") {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/flaky") && failureCount < 1) {
        failureCount += 1;
        return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname }), {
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

function client(): DtlClient {
  return new DtlClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
}

describe("SDK", () => {
  test("SDK_ENDPOINTS covers the whole spec and is unique", () => {
    expect(SDK_ENDPOINTS.length).toBe(107);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(107);
    expect(SDK_ENDPOINTS.some((entry) => entry.operationId === "Labs_Get")).toBe(true);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "DELETE").length).toBeGreaterThan(10);
  });

  test("call() performs a parameterless GET and sends api-version", async () => {
    recorded.length = 0;
    const result = await client().call<{ ok: boolean }>("ProviderOperations_List");
    expect(result.ok).toBe(true);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe("/providers/Microsoft.DevTestLab/operations");
    expect(recorded[0]?.query).toContain("api-version=2016-05-15");
  });

  test("call() expands path parameters and keeps query parameters", async () => {
    recorded.length = 0;
    await client().call("Labs_Get", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1", name: "lab-1" },
      query: { $expand: "properties($select=defaultStorageAccount)" },
    });
    expect(recorded[0]?.path).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DevTestLab/labs/lab-1");
    const query = decodeURIComponent(recorded[0]?.query ?? "");
    expect(query).toContain("$expand=properties($select=defaultStorageAccount)");
  });

  test("call() sends a JSON body for POST operations", async () => {
    recorded.length = 0;
    await client().call("Labs_CreateEnvironment", {
      pathParams: { subscriptionId: "s", resourceGroupName: "r", name: "l" },
      body: { name: "vm", properties: { size: "Standard_DS1" } },
    });
    expect(recorded[0]?.method).toBe("POST");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ name: "vm", properties: { size: "Standard_DS1" } });
  });

  test("missing path parameter and unknown operationId are rejected", async () => {
    await expect(client().call("Labs_Get", { pathParams: { subscriptionId: "s" } })).rejects.toThrow(
      "Missing path parameter"
    );
    await expect(client().call("Nope_Unknown")).rejects.toThrow("Unknown operationId");
  });

  test("non-2xx responses raise ApiError", async () => {
    const error = await client()
      .call("ProviderOperations_List", { query: { probe: "missing" } })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  test("503 responses are retried", async () => {
    failureCount = 0;
    const recovered = await client().request<{ ok: boolean }>("GET", "/flaky");
    expect(recovered.ok).toBe(true);
    expect(failureCount).toBe(1);
  });

  test("buildUrl blocks protocol-relative and absolute paths", () => {
    expect(() => client().buildUrl("//evil.example/steal")).toThrow();
    expect(() => client().buildUrl("https://evil.example/steal")).toThrow();
  });
});

describe("MCP", () => {
  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("tool schema is generated from path parameters and rejects unknown keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Disks_Attach");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    const good = schema?.safeParse({
      pathParams: { subscriptionId: "s", resourceGroupName: "r", labName: "l", userName: "u", name: "d" },
      body: { leasedByLabVmId: "/subscriptions/s/vm" },
    });
    expect(good?.success).toBe(true);
    const missing = schema?.safeParse({ pathParams: { subscriptionId: "s" } });
    expect(missing?.success).toBe(false);
    const bad = schema?.safeParse({
      pathParams: { subscriptionId: "s", resourceGroupName: "r", labName: "l", userName: "u", name: "d" },
      extra: true,
    });
    expect(bad?.success).toBe(false);
  });

  test("tool handler calls the SDK and returns text content", async () => {
    recorded.length = 0;
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("gallery_images_list", {
      pathParams: { subscriptionId: "s", resourceGroupName: "r", labName: "l" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(recorded[0]?.path).toBe("/subscriptions/s/resourceGroups/r/providers/Microsoft.DevTestLab/labs/l/galleryimages");
  });

  test("tool handler reports validation and HTTP errors", async () => {
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("labs_get", { pathParams: {} });
    expect(invalid.isError).toBe(true);
    const missing = await mcp.callTool("provider_operations_list", { pathParams: {}, query: { probe: "missing" } });
    expect(missing.isError).toBe(true);
    const unknown = await mcp.callTool("no_such_tool", {});
    expect(unknown.isError).toBe(true);
  });
});
