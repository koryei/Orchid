import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ENDPOINT_ROWS,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  StorageApiError,
  StorageClient,
  buildUrl,
  callMcpTool,
} from "../src/index";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({ method: request.method, pathname: url.pathname, search: url.search, body });
      if (url.pathname.endsWith("/flaky")) {
        return new Response(JSON.stringify({ error: "unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (url.pathname.includes("/missing")) {
        return new Response(JSON.stringify({ error: { code: 404 } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (request.method === "DELETE") {
        return new Response("", { status: 204 });
      }
      return new Response(JSON.stringify({ kind: "storage#test", method: request.method, path: url.pathname }), {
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

function newClient(): StorageClient {
  return new StorageClient({ baseUrl, maxRetries: 0, timeoutMs: 2000 });
}

describe("StorageClient", () => {
  test("lists buckets with query parameters", async () => {
    recorded.length = 0;
    const client = newClient();
    const result = (await client.call("GET", "/b", {
      query: { project: "demo-project", maxResults: 5, prefix: "logs-" },
    })) as { kind: string };
    expect(result.kind).toBe("storage#test");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.pathname).toBe("/b");
    expect(recorded[0]?.search).toContain("project=demo-project");
    expect(recorded[0]?.search).toContain("maxResults=5");
    expect(recorded[0]?.search).toContain("prefix=logs-");
  });

  test("substitutes path parameters and sends a JSON body", async () => {
    recorded.length = 0;
    const client = newClient();
    await client.call("POST", "/b/{bucket}/o", {
      pathParams: { bucket: "my-bucket" },
      query: { name: "hello.txt" },
      body: { name: "hello.txt", contentType: "text/plain" },
    });
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.pathname).toBe("/b/my-bucket/o");
    expect(recorded[0]?.search).toContain("name=hello.txt");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ name: "hello.txt", contentType: "text/plain" });
  });

  test("calls an operation by operationId", async () => {
    recorded.length = 0;
    const client = newClient();
    const result = (await client.callOperation("storage.buckets.get", {
      pathParams: { bucket: "abc" },
    })) as { path: string };
    expect(result.path).toBe("/b/abc");
    expect(recorded[0]?.method).toBe("GET");
  });

  test("handles an empty delete response", async () => {
    const client = newClient();
    const result = await client.call("DELETE", "/b/{bucket}", { pathParams: { bucket: "gone" } });
    expect(result).toBeUndefined();
  });

  test("surfaces non-2xx responses as StorageApiError", async () => {
    const client = newClient();
    const failure = client.request("GET", "/b/{bucket}/missing", { pathParams: { bucket: "nope" } });
    await expect(failure).rejects.toBeInstanceOf(StorageApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
  });

  test("retries retryable failures when retries are enabled", async () => {
    recorded.length = 0;
    const client = new StorageClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 2000 });
    await expect(client.request("GET", "/flaky")).rejects.toBeInstanceOf(StorageApiError);
    expect(recorded.length).toBe(3);
  });

  test("rejects unsafe path parameters", () => {
    expect(() => buildUrl("https://example.com/v1", "/b/{bucket}", { bucket: "../admin" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => buildUrl("https://example.com/v1", "/b/{bucket}", { bucket: "a%2Fb" })).toThrow(
      /Unsafe path parameter/
    );
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://example.com/v1", "/b/{bucket}")).toThrow(/Missing required path parameter/);
  });
});

describe("endpoint parity", () => {
  test("every row is exported in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_ROWS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(ENDPOINT_ROWS.length);
    expect(keys.has("GET /b/{bucket}/o/{object}")).toBe(true);
    expect(keys.has("POST /b/{sourceBucket}/o/{sourceObject}/rewriteTo/b/{destinationBucket}/o/{destinationObject}")).toBe(
      true
    );
  });
});

describe("MCP tools", () => {
  test("every endpoint is exposed with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_ROWS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(ENDPOINT_ROWS.length);
  });

  test("runs a tool handler against the mock server", async () => {
    recorded.length = 0;
    const client = newClient();
    const result = (await callMcpTool(
      "storage_objects_list",
      { bucket: "mcp-bucket", query: { prefix: "docs/" } },
      client
    )) as { path: string };
    expect(result.path).toBe("/b/mcp-bucket/o");
    expect(recorded[0]?.search).toContain("prefix=docs");
  });

  test("validates arguments before calling the network", async () => {
    const client = newClient();
    await expect(callMcpTool("storage_buckets_get", { bucket: "" }, client)).rejects.toThrow();
    await expect(callMcpTool("unknown_tool", {}, client)).rejects.toThrow(/Unknown MCP tool/);
  });

  test("schema generated from path parameters is strict", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.path === "/b/{bucket}/o/{object}/acl/{entity}");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({ bucket: "b", object: "o", entity: "allUsers" }).success).toBe(true);
    expect(schema?.safeParse({ bucket: "b", object: "o" }).success).toBe(false);
    expect(schema?.safeParse({ bucket: "b", object: "o", entity: "e", extra: 1 }).success).toBe(false);
  });
});
