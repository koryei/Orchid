import { describe, expect, test } from "bun:test";
import {
  CloudFunctionsApiError,
  CloudFunctionsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responseBody: unknown) {
  const calls: Recorded[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(responseBody), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

describe("CloudFunctionsClient", () => {
  test("exposes every OpenAPI endpoint in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(18);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("DELETE /v2alpha/{name}")).toBe(true);
    expect(keys.has("GET /v2alpha/{name}")).toBe(true);
    expect(keys.has("PATCH /v2alpha/{name}")).toBe(true);
    expect(keys.has("GET /v2alpha/{name}/locations")).toBe(true);
    expect(keys.has("GET /v2alpha/{name}/operations")).toBe(true);
    expect(keys.has("POST /v2alpha/{name}:abortFunctionUpgrade")).toBe(true);
    expect(keys.has("POST /v2alpha/{name}:commitFunctionUpgrade")).toBe(true);
    expect(keys.has("POST /v2alpha/{name}:generateDownloadUrl")).toBe(true);
    expect(keys.has("POST /v2alpha/{name}:redirectFunctionUpgradeTraffic")).toBe(true);
    expect(keys.has("POST /v2alpha/{name}:rollbackFunctionUpgradeTraffic")).toBe(true);
    expect(keys.has("POST /v2alpha/{name}:setupFunctionUpgradeConfig")).toBe(true);
    expect(keys.has("GET /v2alpha/{parent}/functions")).toBe(true);
    expect(keys.has("POST /v2alpha/{parent}/functions")).toBe(true);
    expect(keys.has("POST /v2alpha/{parent}/functions:generateUploadUrl")).toBe(true);
    expect(keys.has("GET /v2alpha/{parent}/runtimes")).toBe(true);
    expect(keys.has("GET /v2alpha/{resource}:getIamPolicy")).toBe(true);
    expect(keys.has("POST /v2alpha/{resource}:setIamPolicy")).toBe(true);
    expect(keys.has("POST /v2alpha/{resource}:testIamPermissions")).toBe(true);
  });

  test("deleteFunction issues DELETE with encoded resource name and auth header", async () => {
    const { fetchImpl, calls } = mockFetch({ name: "operations/abc", done: true });
    const client = new CloudFunctionsClient({ accessToken: "token-1", fetchImpl });
    const result = await client.deleteFunction("projects/p/locations/l/functions/f");
    expect(result.name).toBe("operations/abc");
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://cloudfunctions.googleapis.com/v2alpha/projects/p/locations/l/functions/f",
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("listFunctions serializes query parameters", async () => {
    const { fetchImpl, calls } = mockFetch({ functions: [{ name: "f1" }], nextPageToken: "" });
    const client = new CloudFunctionsClient({ fetchImpl });
    const result = await client.listFunctions("projects/p/locations/l", {
      query: { pageSize: 10, pageToken: "next", filter: "state=ACTIVE" },
    });
    expect(result.functions?.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2alpha/projects/p/locations/l/functions");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
  });

  test("createFunction sends a JSON body with content type", async () => {
    const { fetchImpl, calls } = mockFetch({ name: "operations/create" });
    const client = new CloudFunctionsClient({ fetchImpl });
    await client.createFunction("projects/p/locations/l", {
      query: { functionId: "my-fn" },
      body: { description: "hello" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ description: "hello" }));
  });

  test("non-2xx responses raise CloudFunctionsApiError", async () => {
    const failing = (async () => new Response("boom", { status: 503 })) as unknown as typeof fetch;
    const client = createClient({ fetchImpl: failing });
    await expect(client.getOperation("operations/x")).rejects.toBeInstanceOf(CloudFunctionsApiError);
  });

  test("abort signal cancels the request", async () => {
    const hanging = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof fetch;
    const client = new CloudFunctionsClient({ fetchImpl: hanging });
    const controller = new AbortController();
    const pending = client.getOperation("operations/x", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP tools", () => {
  test("every tool has a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/v2alpha/")).toBe(true);
    }
  });

  test("callTool routes to the SDK and validates input", async () => {
    const { fetchImpl, calls } = mockFetch({ permissions: ["cloudfunctions.functions.get"] });
    const server = createMcpServer({ fetchImpl });
    const result = await server.callTool("testIamPermissions", {
      resource: "projects/p/locations/l/functions/f",
      body: { permissions: ["cloudfunctions.functions.get"] },
    });
    expect(result.permissions).toEqual(["cloudfunctions.functions.get"]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain(":testIamPermissions");
  });

  test("callTool rejects invalid input", async () => {
    const { fetchImpl } = mockFetch({});
    const server = createMcpServer({ fetchImpl });
    await expect(server.callTool("listFunctions", { parent: "" })).rejects.toThrow();
  });

  test("callTool rejects unknown tools", async () => {
    const { fetchImpl } = mockFetch({});
    const server = createMcpServer({ fetchImpl });
    await expect(server.callTool("doesNotExist", {})).rejects.toThrow("Unknown MCP tool");
  });

  test("getIamPolicy forwards requested policy version", async () => {
    const { fetchImpl, calls } = mockFetch({ version: 3, bindings: [] });
    const server = createMcpServer({ fetchImpl });
    const policy = await server.callTool("getIamPolicy", {
      resource: "projects/p/locations/l/functions/f",
      requestedPolicyVersion: 3,
    });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });
});
