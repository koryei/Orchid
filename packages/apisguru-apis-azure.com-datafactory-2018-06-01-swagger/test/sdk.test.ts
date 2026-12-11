import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  DataFactoryClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpTools,
  fillPath,
} from "../src/index";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  contentType: string | null;
  body: string | null;
}

const recorded: Recorded[] = [];
let retryHits = 0;
let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";

const OPERATIONS_PATH = "/providers/Microsoft.DataFactory/operations";
const FACTORY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req: Request): Promise<Response> {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? null : await req.text();
      recorded.push({
        method: req.method,
        pathname: url.pathname,
        search: url.search,
        contentType: req.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/operations")) {
        return Response.json({ value: [{ name: "Microsoft.DataFactory/factories/read" }] });
      }
      if (url.pathname.includes("retryable")) {
        retryHits += 1;
        if (retryHits === 1) {
          return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
        }
        return Response.json({ recovered: true });
      }
      if (url.pathname.includes("missingResource")) {
        return Response.json({ error: { code: "NotFound", message: "nope" } }, { status: 404 });
      }
      return Response.json({ ok: true, method: req.method });
    },
  });
  baseUrl = server.url.origin;
});

afterAll(() => {
  server?.stop(true);
});

function makeClient(extra: { headers?: Record<string, string> } = {}): DataFactoryClient {
  return new DataFactoryClient({
    baseUrl,
    maxRetries: 1,
    baseDelayMs: 1,
    timeoutMs: 5_000,
    ...extra,
  });
}

describe("DataFactoryClient", () => {
  test("lists operations and sends the default api-version query", async () => {
    const client = makeClient();
    const result = await client.call("GET", OPERATIONS_PATH);
    expect(result).toEqual({ value: [{ name: "Microsoft.DataFactory/factories/read" }] });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe(OPERATIONS_PATH);
    expect(last?.search).toContain("api-version=2018-06-01");
  });

  test("substitutes and encodes path parameters", () => {
    const path = fillPath(FACTORY_PATH, {
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      factoryName: "factory/one",
    });
    expect(path).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DataFactory/factories/factory%2Fone"
    );
    expect(() => fillPath("/subscriptions/{subscriptionId}")).toThrow("subscriptionId");
  });

  test("sends a JSON body for write operations", async () => {
    const client = makeClient();
    await client.call(
      "PUT",
      `${FACTORY_PATH}/pipelines/{pipelineName}`,
      {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
        factoryName: "factory",
        pipelineName: "pipe",
      },
      { body: { name: "pipe", properties: { activities: [] } } }
    );
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.contentType).toContain("application/json");
    expect(last?.body).toBe('{"name":"pipe","properties":{"activities":[]}}');
  });

  test("retries a 503 response and then succeeds", async () => {
    const client = makeClient();
    const result = await client.call("GET", "/retryable");
    expect(result).toEqual({ recovered: true });
    expect(retryHits).toBe(2);
  });

  test("throws ApiError carrying the status for error responses", async () => {
    const client = makeClient();
    const promise = client.call("GET", "/missingResource");
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    try {
      await client.call("GET", "/missingResource");
    } catch (error) {
      expect(error instanceof ApiError ? error.status : 0).toBe(404);
    }
  });

  test("rejects header values containing CRLF", async () => {
    const client = makeClient({ headers: { "X-Injected": "a\r\nb" } });
    await expect(client.call("GET", OPERATIONS_PATH)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a Zod inputSchema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.length).toBeGreaterThan(70);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });

  test("tool handler calls the SDK for a real operation", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "Operations_List");
    expect(tool).toBeDefined();
    const result = await tool?.handler({});
    expect(result?.isError).toBeUndefined();
    expect(JSON.parse(result?.content[0]?.text ?? "null")).toEqual({
      value: [{ name: "Microsoft.DataFactory/factories/read" }],
    });
  });

  test("tool handler reports invalid input without calling the API", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "Factories_Get");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ subscriptionId: "" });
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("Invalid input");
  });
});
