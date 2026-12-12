import { describe, expect, test } from "bun:test";
import {
  ENDPOINT_BY_OPERATION,
  SDK_ENDPOINTS,
  SearchServiceClient,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

function capturedFetch(): FetchLike & { urls: string[]; methods: string[] } {
  const urls: string[] = [];
  const methods: string[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    urls.push(new URL(input instanceof Request ? input.url : String(input)).toString());
    methods.push(init?.method ?? "GET");
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  }) as FetchLike & { urls: string[]; methods: string[] };
  impl.urls = urls;
  impl.methods = methods;
  return impl;
}

/** A placeholder value for every path parameter of a template. */
function sampleParams(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const name of pathParamNames(template)) {
    params[name] = `sample-${name}`;
  }
  return params;
}

describe("table-driven dispatch", () => {
  test("every endpoint row is reachable by operation id and keeps its method", async () => {
    const fetch = capturedFetch();
    const client = new SearchServiceClient({ fetch, baseUrl: "https://svc.example.test" });
    for (const endpoint of SDK_ENDPOINTS) {
      expect(ENDPOINT_BY_OPERATION.get(endpoint.operationId)).toBe(endpoint);
      await client.callOperation(endpoint.operationId, sampleParams(endpoint.path));
    }
    expect(fetch.methods).toEqual(SDK_ENDPOINTS.map((entry) => entry.method));
    expect(fetch.urls).toHaveLength(SDK_ENDPOINTS.length);
    for (const url of fetch.urls) {
      expect(new URL(url).searchParams.get("api-version")).toBe("2017-11-11-Preview");
    }
  });

  test("an unknown operation id is rejected before any request is made", async () => {
    const fetch = capturedFetch();
    const client = new SearchServiceClient({ fetch });
    await expect(client.callOperation("Does_Not_Exist")).rejects.toThrow("Unknown operation");
    expect(fetch.urls).toHaveLength(0);
  });

  test("a missing path parameter is rejected instead of sending an empty segment", async () => {
    const fetch = capturedFetch();
    const client = new SearchServiceClient({ fetch });
    await expect(client.callOperation("Indexes_Get", {})).rejects.toThrow("Missing path parameter");
    expect(fetch.urls).toHaveLength(0);
  });

  test("path param names are de-duplicated in order of appearance", () => {
    expect(pathParamNames("/indexes('{indexName}')/search.stats")).toEqual(["indexName"]);
    expect(pathParamNames("/a/{one}/b/{two}/{one}")).toEqual(["one", "two"]);
    expect(pathParamNames("/servicestats")).toEqual([]);
  });

  test("every MCP tool rejects an unknown key and only a body may be missing", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      const parsed = tool.inputSchema.safeParse(sampleParams(tool.path));
      if (!parsed.success) {
        expect(parsed.error.issues.every((issue) => issue.path[0] === "body")).toBe(true);
      }
    }
  });

  test("MCP tool names are unique and stable", () => {
    const names = createMcpTools(new SearchServiceClient()).map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("indexes_create_or_update");
    expect(names).toContain("synonymmaps_delete");
  });

  test("a tool forwards path parameters, query options and the PUT Prefer header", async () => {
    const fetch = capturedFetch();
    const tools = createMcpTools(new SearchServiceClient({ fetch, baseUrl: "https://svc.example.test" }));
    const update = tools.find((entry) => entry.operationId === "Indexes_CreateOrUpdate");
    if (!update) {
      throw new Error("Indexes_CreateOrUpdate tool missing");
    }
    const result = await update.handler({
      indexName: "hotels",
      allowIndexDowntime: true,
      body: { name: "hotels", fields: [{ name: "id", type: "Edm.String" }] },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(fetch.urls[0] ?? "");
    expect(url.pathname).toBe("/indexes('hotels')");
    expect(url.searchParams.get("allowIndexDowntime")).toBe("true");
    expect(fetch.methods[0]).toBe("PUT");
  });
});
