import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, ServiceFabricMeshClient, type EndpointSpec } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./fixtures";

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "sbz_demo";

/** A benign identifier for every path placeholder of the API. */
const PATH_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  applicationResourceName: "sampleApplication",
  serviceResourceName: "helloWorldService",
  replicaName: "0",
  codePackageName: "sbzDocCode",
  gatewayResourceName: "sampleGateway",
  networkResourceName: "sampleNetwork",
  secretResourceName: "dbConnectionString",
  secretValueResourceName: "v1",
  volumeResourceName: "sampleVolume",
};

function placeholders(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function endpointAt(index: number): EndpointSpec {
  const endpoint = SDK_ENDPOINTS[index];
  if (endpoint === undefined) {
    throw new Error(`missing endpoint ${index}`);
  }
  return endpoint;
}

function fill(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => encodeURIComponent(PATH_VALUES[name] ?? ""));
}

/** Valid MCP input for one operation, derived from its path template. */
function validInput(path: string, hasBody: boolean, hasTail: boolean): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const name of placeholders(path)) {
    input[name] = PATH_VALUES[name];
  }
  if (hasBody) {
    input.body = { location: "EastUS", properties: { description: "created" } };
  }
  if (hasTail) {
    input.tail = 10;
  }
  return input;
}

describe("table-driven parity", () => {
  test("every SDK endpoint has one MCP tool in the same order", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const [index, endpoint] of SDK_ENDPOINTS.entries()) {
      const tool = MCP_TOOLS[index];
      expect(tool?.method).toBe(endpoint.method);
      expect(tool?.path).toBe(endpoint.path);
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(tool?.name).toBe(endpoint.operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase());
    }
  });

  test("every tool schema requires each path placeholder and rejects unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      const names = placeholders(tool.path);
      const complete: Record<string, unknown> = {};
      for (const name of names) {
        complete[name] = PATH_VALUES[name];
      }
      for (const name of names) {
        const missing: Record<string, unknown> = { ...complete };
        delete missing[name];
        expect(tool.inputSchema.safeParse(missing).success).toBe(false);
      }
      expect(tool.inputSchema.safeParse({ ...complete, extra: true }).success).toBe(false);
    }
  });

  test("every tool executes its operation against the recorded transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new ServiceFabricMeshClient({ fetch }));
    for (const [index, tool] of tools.entries()) {
      const endpoint = endpointAt(index);
      const hasBody = endpoint.method === "PUT";
      const hasTail = endpoint.operationId === "codePackageGetContainerLogs";
      const result = await tool.handler(validInput(tool.path, hasBody, hasTail));
      expect(result.isError).toBeUndefined();
      const call = calls[index];
      expect(call?.method).toBe(endpoint.method);
      const url = new URL(call?.url ?? "");
      expect(url.pathname).toBe(fill(endpoint.path));
      expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
      if (hasTail) {
        expect(url.searchParams.get("tail")).toBe("10");
      } else {
        expect(url.searchParams.has("tail")).toBe(false);
      }
      if (hasBody) {
        expect(JSON.parse(call?.body ?? "{}")).toEqual({
          location: "EastUS",
          properties: { description: "created" },
        });
      } else {
        expect(call?.body).toBeUndefined();
      }
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("URL building", () => {
  test("drops empty, null and undefined query values", () => {
    const client = new ServiceFabricMeshClient();
    const url = client.buildUrl("/x", { a: "1", b: "", c: null, d: undefined, e: 0, f: false });
    expect(url.searchParams.get("a")).toBe("1");
    expect(url.searchParams.get("e")).toBe("0");
    expect(url.searchParams.get("f")).toBe("false");
    for (const key of ["b", "c", "d"]) {
      expect(url.searchParams.has(key)).toBe(false);
    }
  });

  test("skips prototype-polluting query keys", () => {
    const client = new ServiceFabricMeshClient();
    const query = JSON.parse('{"__proto__":"polluted","constructor":"polluted","ok":"1"}') as Record<
      string,
      string
    >;
    const url = client.buildUrl("/x", query);
    expect(url.searchParams.get("ok")).toBe("1");
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.has("constructor")).toBe(false);
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("applies the configured base path and keeps the origin", () => {
    const client = new ServiceFabricMeshClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/providers/Microsoft.ServiceFabricMesh/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ServiceFabricMesh/operations");
  });
});

describe("generic request surface", () => {
  test("request() forwards query parameters and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ServiceFabricMeshClient({ fetch });
    await client.request("put", "/widgets/{name}", {
      pathParams: { name: "w 1" },
      query: { top: 5, skip: undefined },
      body: { color: "blue" },
    });
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/widgets/w%201");
    expect(url.searchParams.get("top")).toBe("5");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ color: "blue" });
  });

  test("request() rejects a missing path parameter", async () => {
    const client = new ServiceFabricMeshClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.request("GET", "/widgets/{name}")).rejects.toThrow("Missing path parameter: name");
  });

  test("omitting an optional tail sends no query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: "log" }));
    const client = new ServiceFabricMeshClient({ fetch });
    await client.codePackageGetContainerLogs(SUBSCRIPTION, RESOURCE_GROUP, "app", "svc", "0", "code");
    expect(new URL(calls[0]?.url ?? "").searchParams.has("tail")).toBe(false);
  });

  test("a create call without a body sends no Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sampleVolume" }));
    const client = new ServiceFabricMeshClient({ fetch });
    await client.volumeCreate(SUBSCRIPTION, RESOURCE_GROUP, "sampleVolume", undefined as never);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    expect(calls[0]?.body).toBeUndefined();
  });

  test("a 400 with an Azure error model keeps the parsed body", async () => {
    const body = { error: { code: "InvalidTemplate", message: "bad", details: [{ code: "x", message: "y" }] } };
    const client = new ServiceFabricMeshClient({ fetch: mockFetch(() => json(body, 400)).fetch });
    const error = await client.applicationGet(SUBSCRIPTION, RESOURCE_GROUP, "app").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as { status?: number }).status).toBe(400);
    expect((error as { body?: unknown }).body).toEqual(body);
  });
});
