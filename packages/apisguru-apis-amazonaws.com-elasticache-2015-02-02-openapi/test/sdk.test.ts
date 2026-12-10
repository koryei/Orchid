import { describe, expect, test } from "bun:test";
import spec from "../../../specs/valid/apisguru-apis-amazonaws.com-elasticache-2015-02-02-openapi.json";
import {
  ElastiCacheApiError,
  ElastiCacheClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockClient(
  responder: (request: Captured, index: number) => Response | Promise<Response>
): { client: ElastiCacheClient; requests: Captured[] } {
  const requests: Captured[] = [];
  const fetchImpl = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const captured: Captured = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(captured);
    return Promise.resolve(responder(captured, requests.length - 1));
  };
  const client = new ElastiCacheClient({
    baseUrl: "https://elasticache.us-east-1.amazonaws.com",
    fetch: fetchImpl as typeof globalThis.fetch,
    maxRetries: 1,
  });
  return { client, requests };
}

function specEndpoints(): string[] {
  const doc = spec as { paths: Record<string, Record<string, unknown>> };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (ops[method]) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys;
}

describe("parity", () => {
  test("SDK_ENDPOINTS covers 100% of OpenAPI operations", () => {
    const expected = specEndpoints();
    expect(expected.length).toBe(130);
    const actual = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const key of expected) {
      expect(actual.has(key)).toBe(true);
    }
    expect(SDK_ENDPOINTS.length).toBe(expected.length);
  });

  test("MCP_TOOLS covers 100% of OpenAPI operations with schemas and handlers", () => {
    const expected = specEndpoints();
    const actual = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const key of expected) {
      expect(actual.has(key)).toBe(true);
    }
    expect(MCP_TOOLS.length).toBe(expected.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("listTools exposes every tool name", () => {
    expect(listTools().length).toBe(MCP_TOOLS.length);
    expect(findTool("GET_DescribeCacheClusters")).toBeDefined();
    expect(findTool("nope")).toBeUndefined();
  });
});

describe("client", () => {
  test("GET action sends query parameters and returns the parsed body", async () => {
    const { client, requests } = mockClient(
      () =>
        new Response(JSON.stringify({ CacheClusters: [{ CacheClusterId: "demo" }] }), {
          status: 200,
          headers: { "content-type": "application/json", "x-amzn-requestid": "req-1" },
        })
    );
    const result = await client.callAction("DescribeCacheClusters", "GET", {
      CacheClusterId: "demo",
    });
    expect(requests.length).toBe(1);
    const first = requests[0];
    expect(first?.method).toBe("GET");
    const parsedUrl = new URL(first?.url ?? "");
    expect(parsedUrl.hash).toBe("#Action=DescribeCacheClusters");
    expect(parsedUrl.searchParams.get("CacheClusterId")).toBe("demo");
    expect(parsedUrl.searchParams.get("Version")).toBe("2015-02-02");
    expect(result.status).toBe(200);
    expect(result.data).toEqual({ CacheClusters: [{ CacheClusterId: "demo" }] });
  });

  test("POST action form-encodes parameters in the body", async () => {
    const { client, requests } = mockClient(
      () => new Response("<TagListMessage><Tag/></TagListMessage>", { status: 200 })
    );
    await client.callAction("AddTagsToResource", "POST", {
      ResourceName: "arn:aws:elasticache:us-east-1:123456789012:cluster:demo",
      Tags: ["a", "b"],
    });
    const first = requests[0];
    expect(first?.method).toBe("POST");
    expect(first?.headers.get("content-type")).toContain("application/x-www-form-urlencoded");
    const body = new URLSearchParams(first?.body ?? "");
    expect(body.get("ResourceName")).toBe("arn:aws:elasticache:us-east-1:123456789012:cluster:demo");
    expect(body.getAll("Tags")).toEqual(["a", "b"]);
    expect(body.get("Version")).toBe("2015-02-02");
  });

  test("retries retryable statuses then raises a typed error", async () => {
    const { client, requests } = mockClient(
      () =>
        new Response("<Error><Code>Throttling</Code></Error>", {
          status: 503,
          headers: { "Retry-After": "0" },
        })
    );
    await expect(client.callAction("DescribeEvents", "POST", {})).rejects.toBeInstanceOf(
      ElastiCacheApiError
    );
    expect(requests.length).toBe(2);
  });

  test("a 400 response fails immediately with the error code", async () => {
    const { client, requests } = mockClient(
      () =>
        new Response("<ErrorResponse><Error><Code>CacheClusterNotFound</Code></Error></ErrorResponse>", {
          status: 400,
        })
    );
    const error = await client
      .callAction("DeleteCacheCluster", "POST", { CacheClusterId: "x" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ElastiCacheApiError);
    expect((error as ElastiCacheApiError).status).toBe(400);
    expect((error as ElastiCacheApiError).code).toBe("CacheClusterNotFound");
    expect(requests.length).toBe(1);
  });

  test("aborted requests reject without retrying", async () => {
    const controller = new AbortController();
    controller.abort();
    const { client, requests } = mockClient(() => {
      throw new DOMException("The operation was aborted", "AbortError");
    });
    await expect(
      client.callAction("DescribeUsers", "GET", {}, { signal: controller.signal })
    ).rejects.toThrow();
    expect(requests.length).toBe(1);
  });

  test("timeouts abort the in-flight request", async () => {
    const client = new ElastiCacheClient({
      baseUrl: "https://elasticache.us-east-1.amazonaws.com",
      timeoutMs: 5,
      maxRetries: 0,
      fetch: ((_input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted", "AbortError"));
          });
        })) as typeof globalThis.fetch,
    });
    await expect(client.callAction("DescribeUsers", "GET", {})).rejects.toThrow();
  });

  test("createClient honours the region", () => {
    const client = createClient({ region: "eu-west-1" });
    expect(client.buildUrl("/#Action=DescribeUsers")).toContain("elasticache.eu-west-1.amazonaws.com");
  });
});

describe("mcp", () => {
  test("tool handlers validate input with Zod and call the SDK", async () => {
    const { client, requests } = mockClient(
      () => new Response(JSON.stringify({ Marker: null }), { status: 200 })
    );
    const out = (await callTool(
      "POST_DescribeCacheClusters",
      { CacheClusterId: "demo", MaxRecords: 20 },
      client
    )) as Record<string, unknown>;
    expect(requests.length).toBe(1);
    expect(out["action"]).toBe("DescribeCacheClusters");
    expect(out["method"]).toBe("POST");
    expect(out["status"]).toBe(200);
    expect(requests[0]?.body).toContain("MaxRecords=20");
  });

  test("invalid input is rejected before any request", async () => {
    const { client, requests } = mockClient(() => new Response("", { status: 200 }));
    const tool = findTool("GET_DescribeCacheClusters");
    expect(tool).toBeDefined();
    expect(() => tool?.inputSchema.parse({ MaxRecords: 5000 })).toThrow();
    await expect(
      callTool("GET_DescribeCacheClusters", { MaxRecords: 5000 }, client)
    ).rejects.toThrow();
    expect(requests.length).toBe(0);
  });

  test("generic tools forward parameters and reject unknown tools", async () => {
    const { client, requests } = mockClient(
      () => new Response("<User/>", { status: 200, headers: { "x-amz-request-id": "abc" } })
    );
    const out = (await callTool(
      "GET_DescribeUsers",
      { params: { UserId: "alice", MaxRecords: 50 } },
      client
    )) as Record<string, unknown>;
    expect(requests[0]?.url).toContain("UserId=alice");
    expect(out["requestId"]).toBe("abc");
    await expect(callTool("GET_Nope", {}, client)).rejects.toThrow();
  });
});

describe("helpers", () => {
  test("appendQuery keeps the fragment after the query string", () => {
    expect(appendQuery("/#Action=DescribeUsers", { Marker: "m1" })).toBe(
      "/?Marker=m1#Action=DescribeUsers"
    );
    expect(appendQuery("/#Action=DescribeUsers")).toBe("/#Action=DescribeUsers");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin("https://elasticache.us-east-1.amazonaws.com", "/#Action=X")).toContain(
      "elasticache.us-east-1.amazonaws.com"
    );
    expect(() =>
      resolveSameOrigin("https://elasticache.us-east-1.amazonaws.com", "//evil.example.com/x")
    ).toThrow();
    expect(() =>
      resolveSameOrigin("https://elasticache.us-east-1.amazonaws.com", "/a\\b")
    ).toThrow();
  });
});
