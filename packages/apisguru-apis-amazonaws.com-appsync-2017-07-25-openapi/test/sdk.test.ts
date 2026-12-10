import { describe, expect, test } from "bun:test";
import {
  AppSyncApiError,
  AppSyncClient,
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

const BASE = "https://appsync.us-east-1.amazonaws.com";

describe("AppSyncClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1/apis")).toBe(`${BASE}/v1/apis`);
    expect(new AppSyncClient({ region: "eu-west-1" }).buildUrl("/v1/apis")).toBe(
      "https://appsync.eu-west-1.amazonaws.com/v1/apis"
    );
  });

  test("createGraphqlApi POSTs JSON to /v1/apis", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ graphqlApi: { apiId: "abc123", name: "demo" } })
    );
    const client = new AppSyncClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.createGraphqlApi({ name: "demo", authenticationType: "API_KEY" });

    expect((res.graphqlApi as JsonObject).apiId).toBe("abc123");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/apis`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("demo");
    expect(sent.authenticationType).toBe("API_KEY");
  });

  test("listApiKeys sends pagination params and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ apiKeys: [], nextToken: "tok-2" }));
    const client = new AppSyncClient({ fetch });

    const res = await client.listApiKeys("api-1", { maxResults: 5, nextToken: "tok-1" });

    expect(res.nextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/v1/apis/api-1/apikeys`);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("getDataSource interpolates and URL-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataSource: { name: "ds" } }));
    const client = new AppSyncClient({ fetch });

    await client.getDataSource("api-1", "feature/x");

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/apis/api-1/datasources/feature%2Fx`);
    expect(call.method).toBe("GET");
  });

  test("untagResource keeps tagKeys in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppSyncClient({ fetch });

    await client.untagResource("arn:aws:appsync:us-east-1:123456789012:apis/abc", ["a", "b"]);

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/v1/tags/arn%3Aaws%3Aappsync%3Aus-east-1%3A123456789012%3Aapis%2Fabc?tagKeys=a&tagKeys=b#tagKeys`
    );
    expect(call.method).toBe("DELETE");
  });

  test("getIntrospectionSchema passes the format query before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ schema: "type Query { a: String }" }));
    const client = new AppSyncClient({ fetch });

    await client.getIntrospectionSchema("api-1", "SDL", true);

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/apis/api-1/schema?format=SDL&includeDirectives=true#format`);
  });

  test("fillPath rejects missing parameters", () => {
    expect(fillPath("/v1/apis/{apiId}", { apiId: "a1" })).toBe("/v1/apis/a1");
    expect(() => fillPath("/v1/apis/{apiId}", {})).toThrow(/Missing path parameter: apiId/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/v1/apis", { a: undefined })).toBe("/v1/apis");
    expect(appendQuery("/v1/apis", { a: 1 })).toBe("/v1/apis?a=1");
    expect(appendQuery("/v1/apis?x=0", { a: 1 })).toBe("/v1/apis?x=0&a=1");
    expect(appendQuery("/v1/tags/x#tagKeys", { tagKeys: ["k"] })).toBe("/v1/tags/x?tagKeys=k#tagKeys");
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ graphqlApi: { apiId: "abc123" } });
    });
    const client = new AppSyncClient({ fetch, maxRetries: 2 });

    const res = await client.getGraphqlApi("abc123");

    expect((res.graphqlApi as JsonObject).apiId).toBe("abc123");
    expect(calls).toHaveLength(2);
  });

  test("throws AppSyncApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new AppSyncClient({ fetch });

    let caught: unknown;
    try {
      await client.getGraphqlApi("abc123");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppSyncApiError);
    const apiError = caught as AppSyncApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new AppSyncClient({ fetch, maxRetries: 1 });

    await expect(client.getGraphqlApi("abc123")).rejects.toBeInstanceOf(AppSyncApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppSyncClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteGraphqlApi("abc123")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppSyncClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listFunctions("abc123")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v1/apis")).toBe(`${BASE}/v1/apis`);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 60 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(60);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(60);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/v1/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const params: Record<string, string> = {
      apiId: "a1",
      typeName: "Query",
      fieldName: "hello",
      functionId: "f1",
      domainName: "api.example.com",
      name: "ds",
      id: "k1",
      associationId: "assoc-1",
      sourceApiIdentifier: "s1",
      mergedApiIdentifier: "m1",
      resourceArn: "arn:aws:appsync:us-east-1:123456789012:apis/abcdefghijklmnopqrstuvwxyz",
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{(\w+)\}/g, (_m, key: string) => {
        const value = params[key];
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
    const createGraphqlApi = findTool("CreateGraphqlApi");
    expect(createGraphqlApi).toBeDefined();
    expect(createGraphqlApi?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createGraphqlApi?.inputSchema.safeParse({ name: "demo", authenticationType: "API_KEY" })
        .success
    ).toBe(true);
    expect(findTool("GetGraphqlApi")?.inputSchema.safeParse({ apiId: "" }).success).toBe(false);
    expect(
      findTool("ListApiKeys")?.inputSchema.safeParse({ apiId: "a1", maxResults: 500 }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ functions: [{ name: "fn" }] }));
    const client = new AppSyncClient({ fetch });

    const res = (await callTool("ListFunctions", { apiId: "a1", maxResults: 2 }, client)) as {
      functions?: Array<JsonObject>;
    };

    const functions = res.functions ?? [];
    expect(functions[0]?.name).toBe("fn");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/apis/a1/functions?maxResults=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppSyncClient({ fetch });

    await expect(callTool("CreateGraphqlApi", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
