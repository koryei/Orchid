import { describe, expect, test } from "bun:test";
import {
  DataPipelineApiError,
  DataPipelineClient,
  DEFAULT_BASE_URL,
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

const BASE = "https://datapipeline.us-east-1.amazonaws.com";
const PIPELINE_ID = "df-06372391ZG65EXAMPLE";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/#X-Amz-Target=DataPipeline.ListPipelines")).toEqual({
      path: "/",
      fragmentKeys: ["X-Amz-Target=DataPipeline.ListPipelines"],
    });
    expect(splitTemplate("/objects#marker&limit").fragmentKeys).toEqual(["marker", "limit"]);
    expect(splitTemplate("/pipeline")).toEqual({ path: "/pipeline", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/pipeline/{pipelineId}", { pipelineId: "df-1" })).toBe("/pipeline/df-1");
    expect(fillPath("/objects/{objectId}", { objectId: "a b/c" })).toBe("/objects/a%20b%2Fc");
    expect(() => fillPath("/pipeline/{pipelineId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(encodePathParam("df-1")).toBe("df-1");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/", { marker: undefined, limit: undefined })).toBe("/");
    expect(appendQuery("/", { limit: 5 })).toBe("/?limit=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/pipeline")).toBe(`${BASE}/pipeline`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("DataPipelineClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new DataPipelineClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://datapipeline.eu-west-1.amazonaws.com/"
    );
  });

  test("createPipeline POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ pipelineId: PIPELINE_ID }));
    const client = new DataPipelineClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createPipeline({ name: "n1", uniqueId: "u1" });

    expect(res.pipelineId).toBe(PIPELINE_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).origin).toBe(BASE);
    expect(call.headers.get("X-Amz-Target")).toBe("DataPipeline.CreatePipeline");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("n1");
    expect(sent.uniqueId).toBe("u1");
  });

  test("describeObjects sends the marker as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pipelineObjects: [{ id: "o1", name: "o1", fields: [] }] })
    );
    const client = new DataPipelineClient({ fetch });

    const res = await client.describeObjects({
      pipelineId: PIPELINE_ID,
      objectIds: ["o1"],
      marker: "m1",
    });

    expect(res.pipelineObjects).toHaveLength(1);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("marker")).toBe("m1");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.marker).toBeUndefined();
    expect(sent.pipelineId).toBe(PIPELINE_ID);
  });

  test("queryObjects keeps limit in the query and the rest in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ids: ["o1"], hasMoreResults: false }));
    const client = new DataPipelineClient({ fetch });

    const res = await client.queryObjects({ pipelineId: PIPELINE_ID, sphere: "INSTANCE", limit: 7 });

    expect(res.ids).toEqual(["o1"]);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("limit")).toBe("7");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.sphere).toBe("INSTANCE");
    expect(sent.limit).toBeUndefined();
  });

  test("setTaskStatus returns the parsed JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new DataPipelineClient({ fetch });

    const res = await client.setTaskStatus({ taskId: "t1", taskStatus: "FINISHED" });

    expect(res.ok).toBe(true);
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("DataPipeline.SetTaskStatus");
  });

  test("deletePipeline resolves with undefined for an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new DataPipelineClient({ fetch });

    await expect(client.deletePipeline({ pipelineId: PIPELINE_ID })).resolves.toBeUndefined();
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ pipelineIdList: [] });
    });
    const client = new DataPipelineClient({ fetch, maxRetries: 2 });

    const res = await client.listPipelines();

    expect(res.pipelineIdList).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws DataPipelineApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad" }, 400)
    );
    const client = new DataPipelineClient({ fetch });

    let caught: unknown;
    try {
      await client.pollForTask({ workerGroup: "wg" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DataPipelineApiError);
    const apiError = caught as DataPipelineApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new DataPipelineClient({ fetch, maxRetries: 1 });

    await expect(client.activatePipeline({ pipelineId: PIPELINE_ID })).rejects.toBeInstanceOf(
      DataPipelineApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DataPipelineClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listPipelines()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DataPipelineClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.reportTaskProgress({ taskId: "t1" })).rejects.toThrow();
  });

  test("every endpoint resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const url = new URL(client.buildUrl(parts.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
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
    expect(findTool("CreatePipeline")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreatePipeline")?.inputSchema.safeParse({ name: "n", uniqueId: "u" }).success
    ).toBe(true);
    expect(findTool("SetTaskStatus")?.inputSchema.safeParse({ taskId: "t1" }).success).toBe(false);
    expect(
      findTool("SetTaskStatus")?.inputSchema.safeParse({ taskId: "t1", taskStatus: "DONE" }).success
    ).toBe(false);
    expect(findTool("PollForTask")?.inputSchema.safeParse({ workerGroup: "wg" }).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pipelineObjects: [], marker: undefined, hasMoreResults: false })
    );
    const client = new DataPipelineClient({ fetch });

    const res = await callTool(
      "DescribeObjects",
      { pipelineId: PIPELINE_ID, objectIds: ["o1"] },
      client
    );

    expect((res as { hasMoreResults?: boolean }).hasMoreResults).toBe(false);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("DataPipeline.DescribeObjects");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DataPipelineClient({ fetch });

    await expect(callTool("CreatePipeline", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
