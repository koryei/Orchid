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

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

describe("AppMeshClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/meshes")).toBe(`${BASE}/meshes`);
    expect(new AppMeshClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://appmesh.eu-west-1.amazonaws.com/"
    );
  });

  test("createMesh PUTs the JSON body to /meshes", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ mesh: { meshName: "demo", metadata: { version: 1 } } })
    );
    const client = new AppMeshClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createMesh({ clientToken: "tok", meshName: "demo" });

    expect(res.mesh?.meshName).toBe("demo");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meshes`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent).toEqual({ clientToken: "tok", meshName: "demo" });
  });

  test("listMeshes sends pagination as query parameters and no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ meshes: [{ meshName: "a" }], nextToken: "t2" })
    );
    const client = new AppMeshClient({ fetch });

    const res = await client.listMeshes({ limit: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.meshes[0]?.meshName).toBe("a");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meshes?limit=5&nextToken=t1`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("path parameters are filled and percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ route: { routeName: "r 1" } }));
    const client = new AppMeshClient({ fetch });

    await client.describeRoute({
      meshName: "my mesh",
      routeName: "r/1",
      virtualRouterName: "router",
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meshes/my%20mesh/virtualRouter/router/routes/r%2F1`);
    expect(call.method).toBe("GET");
    expect(() => fillPath("/meshes/{meshName}", {})).toThrow(/Missing path parameter/);
  });

  test("updateVirtualNode PUTs the spec to the virtual node path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ virtualNode: { virtualNodeName: "vn", spec: { listeners: [] } } })
    );
    const client = new AppMeshClient({ fetch });

    const res = await client.updateVirtualNode({
      meshName: "m",
      virtualNodeName: "vn",
      spec: { listeners: [{ portMapping: { port: 8080, protocol: "http" } }] },
    });

    expect(res.virtualNode?.virtualNodeName).toBe("vn");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meshes/m/virtualNodes/vn`);
    expect(call.method).toBe("PUT");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent).toEqual({ spec: { listeners: [{ portMapping: { port: 8080, protocol: "http" } }] } });
  });

  test("deleteVirtualRouter issues a DELETE with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ virtualRouter: { virtualRouterName: "vr" } }));
    const client = new AppMeshClient({ fetch });

    const res = await client.deleteVirtualRouter({ meshName: "m", virtualRouterName: "vr" });

    expect(res.virtualRouter?.virtualRouterName).toBe("vr");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meshes/m/virtualRouters/vr`);
    expect(call.method).toBe("DELETE");
    expect(call.body).toBeUndefined();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ mesh: { meshName: "demo" } });
    });
    const client = new AppMeshClient({ fetch, maxRetries: 2 });

    const res = await client.describeMesh({ meshName: "demo" });

    expect(res.mesh?.meshName).toBe("demo");
    expect(calls).toHaveLength(2);
  });

  test("throws AppMeshApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ForbiddenException", message: "denied" }, 403)
    );
    const client = new AppMeshClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteMesh({ meshName: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppMeshApiError);
    const apiError = caught as AppMeshApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AppMeshClient({ fetch, maxRetries: 1 });

    await expect(client.listVirtualNodes({ meshName: "m" })).rejects.toBeInstanceOf(
      AppMeshApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/meshes")).toBe(`${BASE}/meshes`);
    expect(appendQuery("/meshes", { limit: undefined })).toBe("/meshes");
    expect(appendQuery("/p?x=0#f", { limit: 1 })).toBe("/p?x=0&limit=1#f");
  });

  test("every declared endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{[^}]+\}/g, "resource");
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(filled);
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    expect(findTool("DescribeMesh")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeMesh")?.inputSchema.safeParse({ meshName: "m" }).success).toBe(true);
    expect(findTool("ListMeshes")?.inputSchema.safeParse({ limit: 500 }).success).toBe(false);
    expect(findTool("ListMeshes")?.inputSchema.safeParse({ limit: 10 }).success).toBe(true);
    expect(findTool("CreateMesh")?.inputSchema.safeParse({ meshName: "" }).success).toBe(false);
    expect(
      findTool("CreateVirtualNode")?.inputSchema.safeParse({
        meshName: "m",
        virtualNodeName: "vn",
        spec: { listeners: [{ portMapping: { port: 70000, protocol: "http" } }] },
      }).success
    ).toBe(false);
    expect(
      findTool("CreateVirtualNode")?.inputSchema.safeParse({
        meshName: "m",
        virtualNodeName: "vn",
        spec: { listeners: [{ portMapping: { port: 8080, protocol: "http" } }] },
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ route: { routeName: "r1", virtualRouterName: "vr" } })
    );
    const client = new AppMeshClient({ fetch });

    const res = await callTool(
      "DescribeRoute",
      { meshName: "m", routeName: "r1", virtualRouterName: "vr" },
      client
    );

    expect((res as { route?: { routeName?: string } }).route?.routeName).toBe("r1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meshes/m/virtualRouter/vr/routes/r1`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppMeshClient({ fetch });

    await expect(callTool("DescribeMesh", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
