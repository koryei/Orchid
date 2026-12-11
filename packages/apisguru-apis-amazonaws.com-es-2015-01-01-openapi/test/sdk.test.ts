import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ENDPOINTS_BY_ID,
  SDK_ENDPOINTS,
  SDKError,
  createClient,
} from "../src/client";
import type { ElasticsearchServiceClient } from "../src/client";
import { pathParamNames } from "../src/endpoints/types";
import { MCP_TOOLS, setMCPClient } from "../src/mcp";

interface RecordedRequest {
  method: string;
  path: string;
  search: string;
  body: string;
  contentType: string | null;
}

const recorded: RecordedRequest[] = [];
const counters = new Map<string, number>();

let server: ReturnType<typeof Bun.serve>;
let client: ElasticsearchServiceClient;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const hits = (counters.get(url.pathname) ?? 0) + 1;
      counters.set(url.pathname, hits);
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        body: await request.text(),
        contentType: request.headers.get("content-type"),
      });
      if (url.pathname.endsWith("/throttled") && hits === 1) {
        return new Response(JSON.stringify({ message: "slow down" }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "0" },
        });
      }
      if (url.pathname.endsWith("/unavailable") && hits < 3) {
        return new Response("upstream error", { status: 503 });
      }
      if (url.pathname.includes("/missing")) {
        return new Response(JSON.stringify({ __type: "ResourceNotFoundException" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, hits }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  client = createClient({
    baseUrl: `http://127.0.0.1:${server.port}`,
    retry: { maxAttempts: 3, baseDelayMs: 1, maxDelayMs: 20 },
  });
  setMCPClient(client);
});

afterAll(() => {
  server.stop(true);
});

describe("SDK request building", () => {
  test("encodes path parameters, query values and a JSON body", async () => {
    const endpoint = ENDPOINTS_BY_ID.get("CreateElasticsearchDomain");
    expect(endpoint).toBeDefined();
    if (endpoint === undefined) return;
    const response = await client.call(endpoint, {
      query: { verbose: true, skip: undefined, page: 2 },
      body: { DomainName: "orders" },
    });
    expect(response.status).toBe(200);
    const sent = recorded[recorded.length - 1];
    expect(sent?.method).toBe("POST");
    expect(sent?.path).toBe("/2015-01-01/es/domain");
    expect(sent?.search).toBe("?verbose=true&page=2");
    expect(sent?.contentType).toBe("application/json");
    expect(sent?.body).toBe(JSON.stringify({ DomainName: "orders" }));
  });

  test("encodes path template values with encodeURIComponent", async () => {
    await client.request("GET", "/2015-01-01/es/domain/{DomainName}", {
      pathParams: { DomainName: "a b/c" },
    });
    const sent = recorded[recorded.length - 1];
    expect(sent?.path).toBe("/2015-01-01/es/domain/a%20b%2Fc");
  });

  test("throws when a required path parameter is missing", async () => {
    let caught: unknown;
    try {
      await client.request("GET", "/2015-01-01/es/domain/{DomainName}");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SDKError);
    expect((caught as SDKError).message).toContain("DomainName");
  });
});

describe("SDK retry and error behaviour", () => {
  test("retries a 429 response honouring Retry-After", async () => {
    const response = await client.request("GET", "/throttled");
    expect(response.status).toBe(200);
    expect((response.data as { hits: number }).hits).toBe(2);
  });

  test("retries 503 responses until the service recovers", async () => {
    const response = await client.request("GET", "/unavailable");
    expect(response.status).toBe(200);
    expect((response.data as { hits: number }).hits).toBe(3);
  });

  test("raises SDKError with the parsed error body on 4xx", async () => {
    let caught: unknown;
    try {
      await client.request("GET", "/missing/domain");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SDKError);
    const sdkError = caught as SDKError;
    expect(sdkError.status).toBe(404);
    expect((sdkError.body as { __type: string }).__type).toBe("ResourceNotFoundException");
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("validates arguments against the generated Zod schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "DeleteElasticsearchDomain");
    expect(tool).toBeDefined();
    if (tool === undefined) return;
    expect(tool.inputSchema.safeParse({ pathParams: { DomainName: "orders" } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ pathParams: {} }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ pathParams: { DomainName: "" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
  });

  test("executes a tool handler against the live mock server", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "DescribeElasticsearchDomain");
    expect(tool).toBeDefined();
    if (tool === undefined) return;
    const result = await tool.handler({
      pathParams: { DomainName: "orders" },
      query: { nextToken: "abc" },
    });
    expect(result.status).toBe(200);
    const sent = recorded[recorded.length - 1];
    expect(sent?.method).toBe("GET");
    expect(sent?.path).toBe("/2015-01-01/es/domain/orders");
    expect(sent?.search).toBe("?nextToken=abc");
  });
});

describe("endpoint table", () => {
  test("has unique operation ids and extracts path parameters", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(50);
    expect(pathParamNames("/a/{One}/b/{Two}")).toEqual(["One", "Two"]);
    expect(pathParamNames("/plain")).toEqual([]);
  });
});
