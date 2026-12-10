import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FinSpaceDataApiError,
  FinSpaceDataClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://finspace-api.us-east-1.amazonaws.com";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/user#maxResults")).toEqual({ path: "/user", fragmentKeys: ["maxResults"] });
    expect(splitTemplate("/permission-group/{id}/users#maxResults").fragmentKeys).toEqual([
      "maxResults",
    ]);
    expect(splitTemplate("/datasetsv2")).toEqual({ path: "/datasetsv2", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/datasetsv2/{datasetId}", { datasetId: "ds1" })).toBe("/datasetsv2/ds1");
    expect(fillPath("/user/{userId}", { userId: "a b/c" })).toBe("/user/a%20b%2Fc");
    expect(() => fillPath("/user/{userId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/user", { nextToken: undefined, maxResults: undefined })).toBe("/user");
    expect(appendQuery("/user", { maxResults: 5 })).toBe("/user?maxResults=5");
    expect(appendQuery("/x", { tagKeys: ["a", "b"] })).toBe("/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/datasetsv2")).toBe(`${BASE}/datasetsv2`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("FinSpaceDataClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/datasetsv2")).toBe(`${BASE}/datasetsv2`);
    expect(new FinSpaceDataClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://finspace-api.eu-west-1.amazonaws.com/"
    );
  });

  test("getUser GETs the templated path and forwards default headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ userId: "u1", status: "ENABLED" }));
    const client = new FinSpaceDataClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getUser({ userId: "u1" });

    expect(res.userId).toBe("u1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/user/u1`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("deleteDataset sends clientToken as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasetId: "ds1" }));
    const client = new FinSpaceDataClient({ fetch });

    const res = await client.deleteDataset({ datasetId: "ds1", clientToken: "tok" });

    expect(res.datasetId).toBe("ds1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/datasetsv2/ds1?clientToken=tok`);
  });

  test("createChangeset POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasetId: "ds1", changesetId: "cs1" }));
    const client = new FinSpaceDataClient({ fetch });

    const res = await client.createChangeset({
      datasetId: "ds1",
      changeType: "REPLACE",
      sourceParams: { sourceType: "S3", s3SourcePath: "s3://bucket/key" },
      formatParams: { formatType: "CSV" },
    });

    expect(res.changesetId).toBe("cs1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/datasets/ds1/changesetsv2`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.changeType).toBe("REPLACE");
    expect(sent.datasetId).toBeUndefined();
  });

  test("getProgrammaticAccessCredentials requires the fragment query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ durationInMinutes: 60 }));
    const client = new FinSpaceDataClient({ fetch });

    await client.getProgrammaticAccessCredentials({ environmentId: "env1", durationInMinutes: 60 });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/credentials/programmatic");
    expect(url.searchParams.get("environmentId")).toBe("env1");
    expect(url.searchParams.get("durationInMinutes")).toBe("60");
  });

  test("listUsers keeps maxResults in the query for the fragment-templated path", async () => {
    const { fetch, calls } = mockFetch(() => json({ users: [{ userId: "u1" }], nextToken: "t2" }));
    const client = new FinSpaceDataClient({ fetch });

    const res = await client.listUsers({ maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/user?maxResults=10&nextToken=t1`);
  });

  test("listUsersByPermissionGroup paths the group id and paginates", async () => {
    const { fetch, calls } = mockFetch(() => json({ users: [] }));
    const client = new FinSpaceDataClient({ fetch });

    await client.listUsersByPermissionGroup({ permissionGroupId: "pg1", maxResults: 5 });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/permission-group/pg1/users?maxResults=5`);
  });

  test("getExternalDataViewAccessDetails POSTs without a body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ s3Location: { bucket: "b", key: "k" }, credentials: { accessKeyId: "a" } })
    );
    const client = new FinSpaceDataClient({ fetch });

    const res = await client.getExternalDataViewAccessDetails({ datasetId: "ds1", dataviewId: "dv1" });

    expect(res.s3Location?.bucket).toBe("b");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/datasets/ds1/dataviewsv2/dv1/external-access-details`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ datasets: [] });
    });
    const client = new FinSpaceDataClient({ fetch, maxRetries: 2 });

    const res = await client.listDatasets();

    expect(res.datasets).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws FinSpaceDataApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new FinSpaceDataClient({ fetch });

    let caught: unknown;
    try {
      await client.getDataset({ datasetId: "ds1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FinSpaceDataApiError);
    const apiError = caught as FinSpaceDataApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new FinSpaceDataClient({ fetch, maxRetries: 1 });

    await expect(client.getUser({ userId: "u1" })).rejects.toBeInstanceOf(FinSpaceDataApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FinSpaceDataClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listDatasets()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    const params = {
      permissionGroupId: "pg1",
      userId: "u1",
      datasetId: "ds1",
      changesetId: "cs1",
      dataviewId: "dv1",
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, params);
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 31 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(31);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("GetUser")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetUser")?.inputSchema.safeParse({ userId: "u1" }).success).toBe(true);
    expect(findTool("ListUsers")?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(findTool("ListUsers")?.inputSchema.safeParse({ maxResults: 5 }).success).toBe(true);
    expect(
      findTool("CreateChangeset")?.inputSchema.safeParse({ datasetId: "ds1" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissionGroup: { name: "admins" } }));
    const client = new FinSpaceDataClient({ fetch });

    const res = await callTool("GetPermissionGroup", { permissionGroupId: "pg1" }, client);

    expect((res as { permissionGroup?: { name?: string } }).permissionGroup?.name).toBe("admins");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/permission-group/pg1`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceDataClient({ fetch });

    await expect(callTool("GetUser", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
