import { describe, expect, it, beforeAll, afterAll } from "bun:test";
import {
  createClient,
  fillPath,
  findEndpoint,
  findEndpointByOperationId,
  pathParams,
  SDK_ENDPOINTS,
  OrchidHttpError,
} from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";

interface Received {
  method: string;
  url: string;
  authorization: string | null;
  body: string;
}

const received: Received[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" ? "" : await request.text();
      received.push({
        method: request.method,
        url: url.pathname + url.search,
        authorization: request.headers.get("authorization"),
        body,
      });
      if (url.pathname === "/api/v1/namespaces/demo/pods") {
        return Response.json({ kind: "PodList", apiVersion: "v1", items: [] }, { status: 200 });
      }
      if (url.pathname === "/api/v1/missing") {
        return new Response("gone", { status: 404 });
      }
      if (url.pathname === "/.well-known/openid-configuration/") {
        return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
      }
      return Response.json({ echo: request.method, path: url.pathname, query: url.search }, { status: 200 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("endpoint table", () => {
  it("exposes a non-empty SDK manifest with unique method/path keys", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  it("contains the well-known Kubernetes endpoints", () => {
    expect(findEndpoint("GET", "/api/v1/namespaces/{namespace}/pods")).toBeDefined();
    expect(findEndpointByOperationId("listCoreV1NamespacedPod")).toBeDefined();
    expect(findEndpoint("GET", "/.well-known/openid-configuration/")).toBeDefined();
  });

  it("extracts and fills path parameters", () => {
    expect(pathParams("/api/v1/namespaces/{namespace}/pods/{name}")).toEqual(["namespace", "name"]);
    expect(fillPath("/api/v1/namespaces/{namespace}/pods/{name}", { namespace: "a b", name: "p/1" })).toBe(
      "/api/v1/namespaces/a%20b/pods/p%2F1"
    );
  });
});

describe("http client", () => {
  it("performs a GET request and parses JSON", async () => {
    const client = createClient({ baseUrl, token: "secret-token" });
    const result = await client.json<{ kind: string }>("GET", "/api/v1/namespaces/{namespace}/pods", {
      params: { namespace: "demo" },
      query: { limit: 5, watch: false },
    });
    expect(result.kind).toBe("PodList");
    const last = received[received.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.url).toBe("/api/v1/namespaces/demo/pods?limit=5&watch=false");
    expect(last?.authorization).toBe("Bearer secret-token");
  });

  it("sends a JSON body on POST and merges headers", async () => {
    const client = createClient({ baseUrl, headers: { "x-custom": "1" } });
    const result = await client.json<{ echo: string }>("POST", "/api/v1/namespaces", {
      body: { metadata: { name: "demo" } },
    });
    expect(result.echo).toBe("POST");
    const last = received[received.length - 1];
    expect(last?.body).toBe(JSON.stringify({ metadata: { name: "demo" } }));
    expect(last?.authorization).toBeNull();
  });

  it("reads a text response", async () => {
    const client = createClient({ baseUrl });
    const text = await client.text("GET", "/.well-known/openid-configuration/");
    expect(text).toBe("{}");
  });

  it("throws a typed error for non-2xx responses", async () => {
    const client = createClient({ baseUrl });
    await expect(client.json("GET", "/api/v1/missing")).rejects.toBeInstanceOf(OrchidHttpError);
  });

  it("calls an operation by operationId", async () => {
    const client = createClient({ baseUrl });
    const result = await client.call<{ kind: string }>("listCoreV1NamespacedPod", {
      params: { namespace: "demo" },
      query: { limit: 1 },
    });
    expect(result.kind).toBe("PodList");
    await expect(client.call("doesNotExistAnywhere")).rejects.toThrow(/unknown operationId/);
  });
});

describe("mcp tools", () => {
  it("mirrors the SDK manifest one tool per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe(tool.method.toUpperCase());
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });

  it("validates input with the generated zod schema", () => {
    const tool = findTool("listCoreV1NamespacedPod");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({ "x-orchid-base-url": baseUrl, namespace: "demo" }).success).toBe(true);
    expect(schema?.safeParse({ namespace: "" }).success).toBe(false);
  });

  it("executes a handler against the mock server", async () => {
    const tool = findTool("listCoreV1NamespacedPod");
    const result = (await tool?.handler({
      "x-orchid-base-url": baseUrl,
      namespace: "demo",
      query: { limit: "2" },
    })) as { kind?: string };
    expect(result.kind).toBe("PodList");
    const last = received[received.length - 1];
    expect(last?.url).toBe("/api/v1/namespaces/demo/pods?limit=2");
  });
});
