import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, createTools, findTool, toToolName } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const calls: RecordedCall[] = [];
let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";
let limitedUrl = "";
let missingUrl = "";
let brokenUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const method = request.method;
      const path = url.pathname;
      const text = method === "GET" || method === "DELETE" ? undefined : await request.text();
      calls.push({ url: request.url, method, body: text });

      if (path.startsWith("/limits")) {
        return new Response(JSON.stringify({ error: { code: "RateLimited", message: "slow down" } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (path.startsWith("/broken")) {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (path.startsWith("/missing")) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      const body = JSON.stringify({
        echo: { method, path, query: Object.fromEntries(url.searchParams), payload: text ?? null },
        value: [{ id: "/labs/lab-1", name: "lab-1", type: "Microsoft.DevTestLab/labs" }],
        nextLink: "https://example.test/next",
      });
      return new Response(body, {
        status: method === "PUT" ? 201 : 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
  limitedUrl = `${baseUrl}/limits`;
  missingUrl = `${baseUrl}/missing`;
  brokenUrl = `${baseUrl}/broken`;
});

afterAll(() => {
  server?.stop(true);
});

const LAB_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs";

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every DevTest Labs operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(57);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${LAB_PATH}`)).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs/{labName}/virtualmachines/{name}/start"
      )
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.DevTestLab/labs")).toBe(true);
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool(toToolName("Lab_ListByResourceGroup"))?.method).toBe("GET");
    expect(findTool("devtestlabs_missing")).toBeUndefined();
  });

  test("generated schemas require the path parameters of their row", () => {
    const tool = findTool(toToolName("VirtualMachine_Start"));
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ pathParams: {} }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        pathParams: {
          subscriptionId: "sub-1",
          resourceGroupName: "rg-1",
          labName: "lab-1",
          name: "vm-1",
        },
      }).success
    ).toBe(true);
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(LAB_PATH, { subscriptionId: "sub-1", resourceGroupName: "rg-1" })).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DevTestLab/labs"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath(LAB_PATH, { subscriptionId: "sub-1" })).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and header injection", () => {
    expect(sanitizePathParam("/subscriptions/abc")).toBe("/subscriptions/abc");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("DevTestLabsClient over a live mock server", () => {
  test("callOperation sends the api-version and honours the path template", async () => {
    const client = createClient({ baseUrl });
    const result = (await client.callOperation("Lab_ListByResourceGroup", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1" },
      query: { $filter: "name eq 'lab-1'", $top: 5 },
    })) as { echo: { method: string; path: string; query: Record<string, string> } };

    expect(result.echo.method).toBe("GET");
    expect(result.echo.path).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DevTestLab/labs");
    expect(result.echo.query["api-version"]).toBe("2015-05-21-preview");
    expect(result.echo.query["$filter"]).toBe("name eq 'lab-1'");
    expect(result.echo.query["$top"]).toBe("5");
  });

  test("callOperation PUTs a JSON body for body operations", async () => {
    const client = createClient({ baseUrl });
    const before = calls.length;
    await client.callOperation("Lab_CreateOrUpdateResource", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1", name: "lab-1" },
      body: { location: "westus", properties: { labStorageType: "Standard" } },
    });

    const call = calls[before];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ location: "westus", properties: { labStorageType: "Standard" } }));
  });

  test("callOperation rejects a body on an operation without one", async () => {
    const client = createClient({ baseUrl });
    await expect(
      client.callOperation("Lab_GetResource", {
        pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1", name: "lab-1" },
        body: { unexpected: true },
      })
    ).rejects.toThrow("body is not supported");
  });

  test("callOperation accepts 204 No Content from a delete", async () => {
    const client = createClient({ baseUrl });
    const result = (await client.callOperation("Schedule_DeleteResource", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1", labName: "lab-1", name: "sched-1" },
    })) as { ok: boolean };

    expect(result.ok).toBe(true);
  });

  test("retries a 429 response with Retry-After and then throws ApiError", async () => {
    const client = createClient({ baseUrl: limitedUrl, baseDelayMs: 1, maxRetries: 2 });
    const before = calls.length;
    await expect(client.request("GET", "/probe")).rejects.toBeInstanceOf(ApiError);
    expect(calls.length).toBe(before + 3);
  });

  test("a successful request after a retry resolves", async () => {
    const client = createClient({ baseUrl, baseDelayMs: 1 });
    const before = calls.length;
    const result = await client.request<{ echo: { path: string } }>("GET", "/ok");
    expect(result.echo.path).toBe("/ok");
    expect(calls.length).toBe(before + 1);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const client = createClient({ baseUrl: missingUrl, baseDelayMs: 1 });
    const before = calls.length;
    await expect(client.request("GET", "/probe")).rejects.toBeInstanceOf(ApiError);
    expect(calls.length).toBe(before + 1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const client = createClient({ baseUrl: brokenUrl, baseDelayMs: 1 });
    await expect(client.request("GET", "/probe")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection", async () => {
    const client = createClient({ baseUrl, headers: { "x-test": "a\r\nb" } });
    await expect(client.request("GET", "/probe")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd" });
    await expect(client.request("GET", "/probe")).rejects.toThrow("Unsupported protocol");
  });

  test("rejects an unknown operationId", async () => {
    const client = createClient({ baseUrl });
    await expect(client.callOperation("Nope_Missing")).rejects.toThrow("Unknown operationId");
  });
});

describe("MCP tool handlers over a live mock server", () => {
  test("lab list tool validates input and calls the SDK", async () => {
    const tools = createTools({ baseUrl });
    const tool = tools.find((entry) => entry.operationId === "Lab_ListBySubscription");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ pathParams: { subscriptionId: "sub-1" }, query: { $top: 3 } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as { echo: { query: Record<string, string> } };
    expect(result.echo.query["$top"]).toBe("3");
  });

  test("artifact source create tool sends the JSON body", async () => {
    const tools = createTools({ baseUrl });
    const tool = tools.find((entry) => entry.operationId === "ArtifactSource_CreateOrUpdateResource");
    expect(tool).toBeDefined();
    if (!tool) return;

    const before = calls.length;
    await tool.handler({
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1", labName: "lab-1", name: "src-1" },
      body: { properties: { uri: "https://github.com/example/artifacts" } },
    });
    expect(calls[before]?.method).toBe("PUT");
    expect(calls[before]?.body).toContain("github.com/example/artifacts");
  });

  test("tool handler rejects invalid input before any request", async () => {
    const tools = createTools({ baseUrl });
    const tool = tools.find((entry) => entry.operationId === "CostInsight_RefreshData");
    expect(tool).toBeDefined();
    if (!tool) return;

    const before = calls.length;
    await expect(tool.handler({ pathParams: { subscriptionId: "sub-1" } })).rejects.toThrow();
    expect(calls.length).toBe(before);
  });
});
