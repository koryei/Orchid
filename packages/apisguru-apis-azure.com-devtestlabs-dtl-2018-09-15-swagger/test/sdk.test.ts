import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import {
  API_VERSION,
  DevTestLabsClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  buildUrl,
  createTools,
  getTool,
  pathParams,
} from "../src/index";

interface Captured {
  method: string;
  url: URL;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const captured: Captured[] = [];
let server: Server<undefined>;
let baseUrl = "";

const SUB = "sub-123";
const RG = "rg-1";
const LAB_NAME = "lab-1";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      captured.push({
        method: request.method,
        url,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/labs/missing")) {
        return Response.json({ error: { code: "NotFound", message: "lab missing" } }, { status: 404 });
      }
      if (url.pathname.endsWith("/claimAnyVm")) {
        return new Response("", { status: 202 });
      }
      return Response.json({ id: url.pathname, name: LAB_NAME, apiVersion: url.searchParams.get("api-version") });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): DevTestLabsClient {
  return new DevTestLabsClient({ baseUrl, token: "test-token" });
}

describe("manifest", () => {
  test("SDK_ENDPOINTS is table driven and unique per operation", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((entry) => entry.operationId === "Labs_Get" && entry.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.some((entry) => entry.operationId === "GlobalSchedules_Retarget" && entry.method === "POST")).toBe(true);
  });

  test("buildUrl expands path parameters and appends api-version", () => {
    const url = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/providers/x", { subscriptionId: SUB });
    expect(url).toBe(`https://management.azure.com/subscriptions/${SUB}/providers/x?api-version=${API_VERSION}`);
    const noVersion = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: SUB }, {}, false);
    expect(noVersion).toBe(`https://management.azure.com/subscriptions/${SUB}`);
  });

  test("pathParams extracts placeholders in order", () => {
    expect(pathParams("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/labs/{labName}")).toEqual([
      "subscriptionId",
      "resourceGroupName",
      "labName",
    ]);
  });
});

describe("client against a real mock HTTP server", () => {
  test("GET operation sends method, path, api-version and bearer token", async () => {
    captured.length = 0;
    const result = await client().call("Labs_Get", {
      params: { subscriptionId: SUB, resourceGroupName: RG, name: LAB_NAME },
      query: { $expand: "properties($select=defaultStorageAccount)" },
    });
    expect(result.status).toBe(200);
    expect(result.ok).toBe(true);
    const request = captured[0];
    expect(request?.method).toBe("GET");
    expect(request?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(request?.url.searchParams.get("$expand")).toBe("properties($select=defaultStorageAccount)");
    expect(request?.authorization).toBe("Bearer test-token");
    expect((request?.url.pathname ?? "").split("/").filter(Boolean)).toEqual([
      "subscriptions",
      SUB,
      "resourceGroups",
      RG,
      "providers",
      "Microsoft.DevTestLab",
      "labs",
      LAB_NAME,
    ]);
  });

  test("PUT operation serialises the JSON body and content type", async () => {
    captured.length = 0;
    const payload = { location: "westus", properties: { labStorageType: "Premium" } };
    const result = await client().call("Labs_CreateOrUpdate", {
      params: { subscriptionId: SUB, resourceGroupName: RG, name: LAB_NAME },
      body: payload,
    });
    expect(result.status).toBe(200);
    const request = captured[0];
    expect(request?.method).toBe("PUT");
    expect(request?.contentType).toBe("application/json");
    expect(JSON.parse(request?.body || "{}")).toEqual(payload);
  });

  test("POST action returns an empty body without throwing", async () => {
    captured.length = 0;
    const result = await client().call("Labs_ClaimAnyVm", {
      params: { subscriptionId: SUB, resourceGroupName: RG, name: LAB_NAME },
    });
    expect(result.status).toBe(202);
    expect(result.data).toBeUndefined();
    expect(captured[0]?.method).toBe("POST");
  });

  test("error responses keep the parsed CloudError payload", async () => {
    const result = await client().call("Labs_Get", {
      params: { subscriptionId: SUB, resourceGroupName: RG, name: "missing" },
    });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(404);
    expect(result.data).toEqual({ error: { code: "NotFound", message: "lab missing" } });
  });

  test("missing path parameter is rejected before any request is sent", async () => {
    captured.length = 0;
    await expect(client().call("Labs_Get", { params: { subscriptionId: SUB } })).rejects.toThrow(
      "missing path parameter: resourceGroupName",
    );
    expect(captured.length).toBe(0);
  });

  test("abort signal cancels the request", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      client().call("Operations_Get", {
        params: { subscriptionId: SUB, locationName: "westus", name: "op-1" },
        signal: controller.signal,
      }),
    ).rejects.toThrow();
  });

  test("async token provider is awaited per request", async () => {
    captured.length = 0;
    const rotating = new DevTestLabsClient({ baseUrl, token: async () => "rotated-token" });
    await rotating.call("Labs_ListBySubscription", { params: { subscriptionId: SUB } });
    expect(captured[0]?.authorization).toBe("Bearer rotated-token");
  });
});

describe("semantic MCP server", () => {
  test("one tool per endpoint with a usable Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const names = pathParams(tool.path);
      const complete: Record<string, string> = {};
      for (const name of names) complete[name] = "value";
      expect(tool.inputSchema.safeParse({ params: complete }).success).toBe(true);
      for (const name of names) {
        const partial = { ...complete };
        delete partial[name];
        expect(tool.inputSchema.safeParse({ params: partial }).success).toBe(false);
      }
    }
  });

  test("tool schema rejects missing path parameters", () => {
    const tool = getTool("VirtualMachines_Get");
    expect(tool.inputSchema.safeParse({ params: { subscriptionId: SUB } }).success).toBe(false);
    const ok = tool.inputSchema.safeParse({
      params: { subscriptionId: SUB, resourceGroupName: RG, labName: LAB_NAME, name: "vm-1" },
    });
    expect(ok.success).toBe(true);
  });

  test("tool handler performs the HTTP call through the SDK client", async () => {
    captured.length = 0;
    const tools = createTools(client());
    const tool = tools.find((entry) => entry.name === "Labs_ListBySubscription");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ params: { subscriptionId: SUB }, query: { $top: 10 } });
    expect(result?.status).toBe(200);
    expect(captured[0]?.method).toBe("GET");
    expect(captured[0]?.url.searchParams.get("$top")).toBe("10");
  });

  test("unknown tool lookup throws", () => {
    expect(() => getTool("Does_Not_Exist")).toThrow("unknown tool: Does_Not_Exist");
  });
});
