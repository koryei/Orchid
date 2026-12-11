import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiGatewayClient,
  ApiGatewayAbortError,
  ApiGatewayError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { abortableFetch } from "./fetch-helper";

interface RecordedRequest {
  method: string;
  path: string;
  query: string;
  body: string;
  contentType: string | null;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
let flakyHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        contentType: request.headers.get("content-type"),
      });
      const mode = request.headers.get("x-mock") ?? "echo";
      if (mode === "slow") {
        await Bun.sleep(200);
        return Response.json({ slow: true });
      }
      if (mode === "flaky") {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ cloudwatchRoleArn: "arn:aws:iam::1:role/cloudwatch" });
      }
      if (mode === "broken") {
        return new Response("unavailable", { status: 503 });
      }
      if (mode === "missing") {
        return Response.json({ message: "not found" }, { status: 404 });
      }
      if (mode === "empty") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ id: "abc", path: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function lastRequest(): RecordedRequest {
  const entry = recorded[recorded.length - 1];
  if (entry === undefined) {
    throw new Error("no request recorded");
  }
  return entry;
}

function mock(mode: string): { o: { headers: Record<string, string> } } {
  return { o: { headers: { "x-mock": mode } } };
}

describe("ApiGatewayClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe("https://apigateway.us-east-1.amazonaws.com");
    expect(createClient().buildUrl("/restapis")).toBe(
      "https://apigateway.us-east-1.amazonaws.com/restapis"
    );
    expect(new ApiGatewayClient({ region: "eu-west-1" }).buildUrl("/restapis")).toBe(
      "https://apigateway.eu-west-1.amazonaws.com/restapis"
    );
  });

  test("CreateRestApi POSTs a JSON body to the mock server", async () => {
    const client = new ApiGatewayClient({ baseUrl, headers: { "X-Api-Key": "k1" } });
    const res = await client.call<JsonObject>("CreateRestApi", { b: { name: "my-api" } });

    expect(res.id).toBe("abc");
    const request = lastRequest();
    expect(request.method).toBe("POST");
    expect(request.path).toBe("/restapis");
    expect(request.contentType).toBe("application/json");
    expect((JSON.parse(request.body) as JsonObject).name).toBe("my-api");
  });

  test("GetRestApi substitutes and encodes path parameters", async () => {
    const client = new ApiGatewayClient({ baseUrl });
    await client.call("GetRestApi", { p: { restapi_id: "api id" } });

    const request = lastRequest();
    expect(request.method).toBe("GET");
    expect(request.path).toBe("/restapis/api%20id");
  });

  test("GetApiKeys forwards pagination query parameters", async () => {
    const client = new ApiGatewayClient({ baseUrl });
    await client.call("GetApiKeys", { q: { limit: 5, position: "p1" } });

    const request = lastRequest();
    expect(request.path).toBe("/apikeys");
    expect(request.query).toBe("?limit=5&position=p1");
  });

  test("GetUsage drops the synthetic fragment marker and sends real query keys", async () => {
    const client = new ApiGatewayClient({ baseUrl });
    await client.call("GetUsage", {
      p: { usageplanId: "u1" },
      q: { startDate: "2016-01-01", endDate: "2016-12-31" },
    });

    const request = lastRequest();
    expect(request.path).toBe("/usageplans/u1/usage");
    expect(request.query).toBe("?startDate=2016-01-01&endDate=2016-12-31");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    const client = new ApiGatewayClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const before = recorded.length;
    const res = await client.call<JsonObject>("GetAccount", mock("flaky"));

    expect(res.cloudwatchRoleArn).toBe("arn:aws:iam::1:role/cloudwatch");
    expect(recorded.length - before).toBe(2);
  });

  test("throws ApiGatewayError with status and parsed body on 404", async () => {
    const client = new ApiGatewayClient({ baseUrl });
    let caught: unknown;
    try {
      await client.call("GetAccount", mock("missing"));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiGatewayError);
    const apiError = caught as ApiGatewayError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).message).toBe("not found");
  });

  test("retries a retryable 503 up to maxRetries then fails", async () => {
    const client = new ApiGatewayClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const before = recorded.length;
    await expect(client.call("GetSdkTypes", mock("broken"))).rejects.toBeInstanceOf(
      ApiGatewayError
    );
    expect(recorded.length - before).toBe(2);
  });

  test("returns undefined for an empty 204 response", async () => {
    const client = new ApiGatewayClient({ baseUrl });
    const res = await client.call("DeleteApiKey", { p: { api_Key: "k1" }, ...mock("empty") });
    expect(res).toBeUndefined();
    expect(lastRequest().method).toBe("DELETE");
  });

  test("aborts a slow request when the timeout elapses", async () => {
    const client = new ApiGatewayClient({
      baseUrl,
      fetch: abortableFetch,
      timeoutMs: 10,
      maxRetries: 0,
    });
    await expect(client.call("GetAccount", mock("slow"))).rejects.toBeInstanceOf(
      ApiGatewayAbortError
    );
  });

  test("rejects while backing off when the caller signal aborts", async () => {
    const controller = new AbortController();
    const client = new ApiGatewayClient({
      baseUrl,
      maxRetries: 3,
      baseDelayMs: 100,
      signal: controller.signal,
    });
    const pending = client.call("GetSdkTypes", mock("broken"));
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toBeInstanceOf(ApiGatewayAbortError);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin("https://apigateway.us-east-1.amazonaws.com", "/restapis")).toBe(
      "https://apigateway.us-east-1.amazonaws.com/restapis"
    );
  });

  test("rejects unsafe path parameters and missing placeholders", () => {
    expect(() => fillPath("/restapis/{restapi_id}", { restapi_id: "../../admin" })).toThrow(
      /Unsafe/
    );
    expect(() => fillPath("/restapis/{restapi_id}", { restapi_id: "a\\b" })).toThrow(/Unsafe/);
    expect(() => fillPath("/restapis/{restapi_id}", {})).toThrow(/Missing required/);
  });

  test("appendQuery leaves paths without params intact and repeats arrays", () => {
    expect(appendQuery("/restapis", { a: undefined })).toBe("/restapis");
    expect(appendQuery("/p#tagKeys", { tagKeys: ["k1", "k2"] })).toBe(
      "/p?tagKeys=k1&tagKeys=k2#tagKeys"
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 120 unique operations with real rows", () => {
    expect(SDK_ENDPOINTS).toHaveLength(120);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(120);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(120);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
  });

  test("every endpoint template resolves inside the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/#.*/s, "").replace(/\{[^}]+\}/g, "sample");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe("https://apigateway.us-east-1.amazonaws.com");
    }
  });

  test("keeps the operations from both table parts in OpenAPI order", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(ids).toContain("CreateApiKey");
    expect(ids).toContain("UpdateGatewayResponse");
    expect(ids).toContain("UpdateUsage");
    expect(ids[0]).toBe("CreateApiKey");
    expect(ids[ids.length - 1]).toBe("UpdateUsage");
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

  test("generated schemas mirror the path template and reject unknown fields", () => {
    expect(findTool("GetAccount")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("GetRestApi")?.inputSchema.safeParse({}).success).toBe(true);
    expect(
      findTool("GetRestApi")?.inputSchema.safeParse({ path: { restapi_id: "a1" } }).success
    ).toBe(true);
    expect(findTool("GetRestApi")?.inputSchema.safeParse({ path: { restapi_id: "" } }).success).toBe(
      false
    );
    expect(findTool("GetRestApi")?.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const client = new ApiGatewayClient({ baseUrl });
    const res = await callTool(
      "GetResources",
      { path: { restapi_id: "a1" }, query: { limit: 2 } },
      client
    );

    expect((res as JsonObject).path).toBe("/restapis/a1/resources");
    const request = lastRequest();
    expect(request.method).toBe("GET");
    expect(request.query).toBe("?limit=2");
  });

  test("handler forwards the body for a write operation", async () => {
    const client = new ApiGatewayClient({ baseUrl });
    await callTool(
      "UpdateRestApi",
      { path: { restapi_id: "a1" }, body: { patchOperations: [] } },
      client
    );

    const request = lastRequest();
    expect(request.method).toBe("PATCH");
    expect(request.path).toBe("/restapis/a1");
    expect((JSON.parse(request.body) as JsonObject).patchOperations).toEqual([]);
  });

  test("handler rejects a missing required path parameter before the network", async () => {
    const client = new ApiGatewayClient({ baseUrl });
    const before = recorded.length;
    await expect(callTool("GetRestApi", { path: {} }, client)).rejects.toThrow(
      /Missing required path parameter/
    );
    expect(recorded.length).toBe(before);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
