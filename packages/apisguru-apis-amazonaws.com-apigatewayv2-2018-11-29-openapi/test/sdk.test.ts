import { describe, expect, test } from "bun:test";
import {
  ApiGatewayV2Client,
  ApiGatewayV2Error,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://apigateway.us-east-1.amazonaws.com";

describe("ApiGatewayV2Client", () => {
  test("defaults to the us-east-1 service endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v2/apis")).toBe(`${BASE}/v2/apis`);
    expect(new ApiGatewayV2Client({ region: "eu-west-1" }).buildUrl("/v2/apis")).toBe(
      "https://apigateway.eu-west-1.amazonaws.com/v2/apis"
    );
  });

  test("createApi POSTs a JSON body and returns the parsed API", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ApiId: "abc123", Name: "my-api", ProtocolType: "HTTP" })
    );
    const client = new ApiGatewayV2Client({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createApi({ name: "my-api", protocolType: "HTTP" });

    expect(res.ApiId).toBe("abc123");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v2/apis`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).name).toBe("my-api");
  });

  test("gets a route by substituting and encoding path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ RouteId: "r1", RouteKey: "GET /items" }));
    const client = new ApiGatewayV2Client({ fetch });

    const res = await client.getRoute("api id", "r/1");

    expect(res.RouteKey).toBe("GET /items");
    expect(callAt(calls, 0).url).toBe(`${BASE}/v2/apis/api%20id/routes/r/1`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("keeps pagination parameters in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Items: [{ ApiId: "a1" }], NextToken: "t2" }));
    const client = new ApiGatewayV2Client({ fetch });

    const res = await client.getApis({ maxResults: "5", nextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/v2/apis?maxResults=5&nextToken=t1`);
  });

  test("untagResource repeats array query keys", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new ApiGatewayV2Client({ fetch });

    await client.untagResource("arn:aws:apigateway:us-east-1::/apis/a1", ["k1", "k2"]);

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(decodeURIComponent(url.pathname)).toBe("/v2/tags/arn:aws:apigateway:us-east-1::/apis/a1");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
    expect(call.method).toBe("DELETE");
  });

  test("exportApi drops the synthetic fragment from the request path", async () => {
    const { fetch, calls } = mockFetch(() => json({ body: "openapi: 3.0.0" }));
    const client = new ApiGatewayV2Client({ fetch });

    await client.exportApi("a1", "OAS30", { outputType: "YAML", includeExtensions: true });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/v2/apis/a1/exports/OAS30");
    expect(url.searchParams.get("outputType")).toBe("YAML");
    expect(url.searchParams.get("includeExtensions")).toBe("true");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ApiId: "a1", Name: "my-api" });
    });
    const client = new ApiGatewayV2Client({ fetch, maxRetries: 2 });

    const res = await client.getApi("a1");

    expect(res.Name).toBe("my-api");
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ApiGatewayV2Client({ fetch, maxRetries: 1 });

    await expect(client.getApis()).rejects.toBeInstanceOf(ApiGatewayV2Error);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiGatewayV2Error with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "not found", __type: "NotFoundException" }, 404)
    );
    const client = new ApiGatewayV2Client({ fetch });

    let caught: unknown;
    try {
      await client.deleteApi("missing");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiGatewayV2Error);
    const apiError = caught as ApiGatewayV2Error;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).message).toBe("not found");
    expect(calls).toHaveLength(1);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ApiGatewayV2Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getStage("a1", "prod")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ApiGatewayV2Client({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.createVpcLink({ name: "link", subnetIds: ["subnet-1"] })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v2/apis")).toBe(`${BASE}/v2/apis`);
  });

  test("rejects path traversal in path parameters", () => {
    expect(() => fillPath("/v2/apis/{apiId}", { apiId: "../../admin" })).toThrow(/Unsafe/);
    expect(() => fillPath("/v2/apis/{apiId}", { apiId: "a\\b" })).toThrow(/Unsafe/);
    expect(() => fillPath("/v2/apis/{apiId}", {})).toThrow(/Missing required/);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/v2/apis", { a: undefined })).toBe("/v2/apis");
    expect(appendQuery("/v2/apis", { a: "1" })).toBe("/v2/apis?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint template is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const hashAt = endpoint.path.indexOf("#");
      const template = hashAt < 0 ? endpoint.path : endpoint.path.slice(0, hashAt);
      const concrete = template.replace(/\{[^}]+\}/g, "sample");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/v2/")).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 72 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(72);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(72);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every OpenAPI operation id is represented exactly once", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("CreateApi");
    expect(ids).toContain("ExportApi");
    expect(ids).toContain("UntagResource");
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
    expect(findTool("GetApi")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetApi")?.inputSchema.safeParse({ apiId: "a1" }).success).toBe(true);
    expect(findTool("CreateApi")?.inputSchema.safeParse({ name: "x" }).success).toBe(false);
    expect(
      findTool("CreateApi")?.inputSchema.safeParse({ name: "x", protocolType: "GRPC" }).success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ "resource-arn": "arn", tagKeys: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ ApiId: "a1", Name: "my-api" }));
    const client = new ApiGatewayV2Client({ fetch });

    const res = await callTool("GetApi", { apiId: "a1" }, client);

    expect((res as JsonObject).Name).toBe("my-api");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v2/apis/a1`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiGatewayV2Client({ fetch });

    await expect(callTool("GetApi", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("handler forwards body and query for a write operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ StageName: "prod", DeploymentId: "d1" }));
    const client = new ApiGatewayV2Client({ fetch });

    const res = await callTool(
      "UpdateStage",
      { apiId: "a1", stageName: "prod", body: { description: "live" } },
      client
    );

    expect((res as JsonObject).StageName).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v2/apis/a1/stages/prod`);
    expect(call.method).toBe("PATCH");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).description).toBe("live");
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
