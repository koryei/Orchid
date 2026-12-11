import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  SDK_ENDPOINTS,
  buildPath,
  buildQuery,
  createClient,
  createMcpServer,
  pathParamNames,
} from "../src/index";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  contentType: string | null;
  body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: Recorded[] = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/plain")) {
        return new Response("plain text body", { headers: { "content-type": "text/plain" } });
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response("{not json", { headers: { "content-type": "application/json" } });
      }
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ kind: "Status", status: "Failure" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ method: request.method, pathname: url.pathname, query: url.search }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("sdk endpoints", () => {
  test("SDK_ENDPOINTS covers the Kubernetes spec surface", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /api/v1/namespaces/{namespace}/pods/{name}")).toBe(true);
    expect(keys.has("POST /api/v1/namespaces")).toBe(true);
    expect(keys.has("DELETE /api/v1/namespaces/{namespace}/pods/{name}/proxy")).toBe(true);
    expect(keys.has("HEAD /api/v1/namespaces/{namespace}/pods/{name}/proxy")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("path parameters are encoded and query parameters are serialized", async () => {
    const runtime = createClient({ baseUrl });
    const endpoint = SDK_ENDPOINTS.find(
      (candidate) => candidate.operationId === "readCoreV1NamespacedPod",
    );
    expect(endpoint).toBeDefined();
    recorded.length = 0;
    const response = await runtime.call("GET", "/api/v1/namespaces/{namespace}/pods/{name}", {
      params: { namespace: "default", name: "web pod" },
      query: { pretty: "true", limit: 5, skipped: undefined },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    const payload = response.data as { method: string; pathname: string; query: string };
    expect(payload.method).toBe("GET");
    expect(payload.pathname).toBe("/api/v1/namespaces/default/pods/web%20pod");
    expect(payload.query).toBe("?pretty=true&limit=5");
    expect(recorded.length).toBe(1);
    expect(recorded[0]?.search).toBe("?pretty=true&limit=5");
  });

  test("operation registry sends JSON bodies for write operations", async () => {
    const runtime = createClient({ baseUrl, headers: { authorization: "Bearer test-token" } });
    recorded.length = 0;
    const response = await runtime.operations["createCoreV1Namespace"]?.({ body: { metadata: { name: "demo" } } });
    expect(response?.status).toBe(200);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.pathname).toBe("/api/v1/namespaces");
    expect(recorded[0]?.contentType).toContain("application/json");
    expect(recorded[0]?.body).toBe(JSON.stringify({ metadata: { name: "demo" } }));
  });

  test("client handles non JSON, malformed JSON and error responses", async () => {
    const runtime = createClient({ baseUrl });
    const plain = await runtime.call("GET", "/plain");
    expect(plain.data).toBe("plain text body");
    const broken = await runtime.call("GET", "/broken");
    expect(broken.data).toBe("{not json");
    const missing = await runtime.call("GET", "/missing");
    expect(missing.status).toBe(404);
    expect(missing.ok).toBe(false);
  });

  test("helpers build paths and queries deterministically", () => {
    expect(pathParamNames("/api/v1/namespaces/{namespace}/pods/{name}/proxy/{path}")).toEqual([
      "namespace",
      "name",
      "path",
    ]);
    expect(buildPath("/a/{b}/c/{d}", { b: "x y" })).toBe("/a/x%20y/c/{d}");
    expect(buildQuery({ a: 1, b: "two", c: undefined, d: null })).toBe("?a=1&b=two");
    expect(buildQuery({})).toBe("");
  });
});

describe("mcp tools", () => {
  test("every endpoint is exposed as a tool with a zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.name).toBe("string");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.method).toBe("string");
      expect(typeof tool.path).toBe("string");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.has("GET /api/v1/namespaces/{namespace}/pods/{name}/log")).toBe(true);
  });

  test("tool schema validates path parameters per endpoint", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.path === "/api/v1/namespaces/{namespace}/configmaps/{name}");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ namespace: "default", name: "cfg" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ namespace: "default" }).success).toBe(false);
  });

  test("tool handlers execute real requests through the SDK", async () => {
    const mcp = createMcpServer({ baseUrl });
    recorded.length = 0;
    const response = await mcp.invoke("readCoreV1NamespacedConfigMap", {
      namespace: "kube-system",
      name: "coredns",
      query: { pretty: "true" },
    });
    expect(response.status).toBe(200);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.pathname).toBe("/api/v1/namespaces/kube-system/configmaps/coredns");
    expect(recorded[0]?.search).toBe("?pretty=true");
  });

  test("unknown tools are rejected", async () => {
    const mcp = createMcpServer({ baseUrl });
    await expect(mcp.invoke("doesNotExist", {})).rejects.toThrow("Unknown MCP tool");
  });
});
