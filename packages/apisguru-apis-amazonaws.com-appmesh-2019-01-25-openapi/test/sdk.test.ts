import { describe, expect, test } from "bun:test";
import {
  AppMeshApiError,
  AppMeshClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://appmesh.us-east-1.amazonaws.com";

const PATH_FIXTURES: Record<string, string> = {
  meshName: "my-mesh",
  virtualGatewayName: "my-gateway",
  gatewayRouteName: "my-gateway-route",
  virtualRouterName: "my-router",
  routeName: "my-route",
  virtualNodeName: "my-node",
  virtualServiceName: "my-service.local",
};

describe("AppMeshClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v20190125/meshes")).toBe(`${BASE}/v20190125/meshes`);
    expect(new AppMeshClient({ region: "eu-west-1" }).buildUrl("/v20190125/meshes")).toBe(
      "https://appmesh.eu-west-1.amazonaws.com/v20190125/meshes"
    );
  });

  test("createMesh PUTs JSON to /v20190125/meshes", async () => {
    const { fetch, calls } = mockFetch(() => json({ mesh: { meshName: "my-mesh" } }));
    const client = new AppMeshClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = (await client.createMesh({ meshName: "my-mesh" })) as JsonObject;

    expect((res.mesh as JsonObject).meshName).toBe("my-mesh");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v20190125/meshes`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ meshName: "my-mesh" });
  });

  test("listMeshes sends pagination params and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ meshes: [], nextToken: "tok-2" }));
    const client = new AppMeshClient({ fetch });

    await client.listMeshes({ limit: 5, nextToken: "tok-1" });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/v20190125/meshes`);
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("describeVirtualNode interpolates and URL-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ virtualNode: { virtualNodeName: "my node" } }));
    const client = new AppMeshClient({ fetch });

    await client.describeVirtualNode("my-mesh", "my node", { meshOwner: "123456789012" });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/v20190125/meshes/my-mesh/virtualNodes/my%20node?meshOwner=123456789012`
    );
    expect(call.method).toBe("GET");
  });

  test("listTagsForResource keeps the query params before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [] }));
    const client = new AppMeshClient({ fetch });

    await client.listTagsForResource("arn:aws:appmesh:us-east-1:123456789012:mesh/my-mesh", {
      limit: 2,
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/v20190125/tags?resourceArn=arn%3Aaws%3Aappmesh%3Aus-east-1%3A123456789012%3Amesh%2Fmy-mesh&limit=2#resourceArn`
    );
    expect(call.method).toBe("GET");
  });

  test("untagResource PUTs tag keys and keeps the resource ARN in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppMeshClient({ fetch });

    await client.untagResource("arn:aws:appmesh:us-east-1:123456789012:mesh/my-mesh", {
      tagKeys: ["a", "b"],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(
      `${BASE}/v20190125/untag?resourceArn=arn%3Aaws%3Aappmesh%3Aus-east-1%3A123456789012%3Amesh%2Fmy-mesh#resourceArn`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tagKeys: ["a", "b"] });
  });

  test("fillPath rejects missing parameters", () => {
    expect(fillPath("/meshes/{meshName}", { meshName: "m" })).toBe("/meshes/m");
    expect(() => fillPath("/meshes/{meshName}", {})).toThrow(/Missing path parameter: meshName/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/meshes", { a: undefined })).toBe("/meshes");
    expect(appendQuery("/meshes", { a: 1 })).toBe("/meshes?a=1");
    expect(appendQuery("/meshes?x=0", { a: 1 })).toBe("/meshes?x=0&a=1");
    expect(appendQuery("/tags#resourceArn", { resourceArn: "arn" })).toBe(
      "/tags?resourceArn=arn#resourceArn"
    );
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ mesh: { meshName: "my-mesh" } });
    });
    const client = new AppMeshClient({ fetch, maxRetries: 2 });

    const res = (await client.describeMesh("my-mesh")) as JsonObject;

    expect((res.mesh as JsonObject).meshName).toBe("my-mesh");
    expect(calls).toHaveLength(2);
  });

  test("throws AppMeshApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new AppMeshClient({ fetch });

    let caught: unknown;
    try {
      await client.describeMesh("my-mesh");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppMeshApiError);
    const apiError = caught as AppMeshApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new AppMeshClient({ fetch, maxRetries: 1 });

    await expect(client.deleteMesh("my-mesh")).rejects.toBeInstanceOf(AppMeshApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppMeshClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteMesh("my-mesh")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppMeshClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listVirtualNodes("my-mesh")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v20190125/meshes")).toBe(`${BASE}/v20190125/meshes`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{(\w+)\}/g, (_m, key: string) => {
        const value = PATH_FIXTURES[key];
        if (value === undefined) {
          throw new Error(`no fixture for ${key}`);
        }
        return value;
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 38 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(38);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(38);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/v20190125/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const createMesh = findTool("CreateMesh");
    expect(createMesh).toBeDefined();
    expect(createMesh?.inputSchema.safeParse({}).success).toBe(false);
    expect(createMesh?.inputSchema.safeParse({ body: { meshName: "my-mesh" } }).success).toBe(true);
    expect(findTool("DescribeMesh")?.inputSchema.safeParse({ meshName: "" }).success).toBe(false);
    expect(findTool("ListMeshes")?.inputSchema.safeParse({ limit: 500 }).success).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ virtualNodes: [{ virtualNodeName: "my-node" }] }));
    const client = new AppMeshClient({ fetch });

    const res = (await callTool(
      "ListVirtualNodes",
      { meshName: "my-mesh", limit: 2 },
      client
    )) as JsonObject;

    const nodes = (res.virtualNodes as Array<JsonObject>) ?? [];
    expect(nodes[0]?.virtualNodeName).toBe("my-node");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v20190125/meshes/my-mesh/virtualNodes?limit=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppMeshClient({ fetch });

    await expect(callTool("CreateMesh", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
