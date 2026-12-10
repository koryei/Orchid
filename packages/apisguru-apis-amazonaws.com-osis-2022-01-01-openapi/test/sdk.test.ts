import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OsisApiError,
  OsisClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathSegment,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

/** Turns an OpenAPI path template into a concrete, dispatchable path. */
function concretePath(template: string): string {
  return template
    .replace("{PipelineName}", "my-pipeline")
    .replace("{BlueprintName}", "S3ScanLogs")
    .replace("#arn", "arn-probe");
}

const BASE = "https://osis.us-east-1.amazonaws.com";
const ARN = "arn:aws:osis:us-east-1:123456789012:pipeline/my-pipeline";

describe("OsisClient", () => {
  test("defaults to us-east-1 and honours region and baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2022-01-01/osis/listPipelines")).toBe(
      `${BASE}/2022-01-01/osis/listPipelines`
    );
    expect(new OsisClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://osis.eu-west-1.amazonaws.com/"
    );
    expect(new OsisClient({ baseUrl: "http://localhost:8080/" }).buildUrl("/x")).toBe(
      "http://localhost:8080/x"
    );
  });

  test("createPipeline POSTs a JSON body and returns the created pipeline", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Pipeline: { PipelineName: "my-pipeline", Status: "CREATING" } })
    );
    const client = new OsisClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createPipeline({
      PipelineName: "my-pipeline",
      MinUnits: 1,
      MaxUnits: 2,
      PipelineConfigurationBody: "version: 2\n",
      Tags: [{ Key: "env", Value: "test" }],
    });

    expect(res.Pipeline?.Status).toBe("CREATING");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2022-01-01/osis/createPipeline`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("Osis.CreatePipeline");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.PipelineName).toBe("my-pipeline");
    expect(sent.MaxUnits).toBe(2);
  });

  test("getPipeline issues a bodiless GET with the encoded path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipeline: { PipelineName: "my-pipeline" } }));
    const client = new OsisClient({ fetch });

    const res = await client.getPipeline("my-pipeline");

    expect(res.Pipeline?.PipelineName).toBe("my-pipeline");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2022-01-01/osis/getPipeline/my-pipeline`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("listPipelines keeps every pagination parameter in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipelines: [], NextToken: "t2" }));
    const client = new OsisClient({ fetch });

    const res = await client.listPipelines({ maxResults: 5, nextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2022-01-01/osis/listPipelines?maxResults=5&nextToken=t1`);
    expect(call.method).toBe("GET");
  });

  test("listTagsForResource sends the ARN as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "env", Value: "test" }] }));
    const client = new OsisClient({ fetch });

    const res = await client.listTagsForResource(ARN);

    expect(res.Tags?.[0]?.Key).toBe("env");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/2022-01-01/osis/listTagsForResource/");
    expect(url.searchParams.get("arn")).toBe(ARN);
    expect(call.method).toBe("GET");
  });

  test("tagResource and untagResource POST bodies to ARN-scoped paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OsisClient({ fetch });

    await client.tagResource(ARN, { Tags: [{ Key: "a", Value: "b" }] });
    await client.untagResource(ARN, { TagKeys: ["a"] });

    expect(new URL(callAt(calls, 0).url).searchParams.get("arn")).toBe(ARN);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ Tags: [{ Key: "a", Value: "b" }] });
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({ TagKeys: ["a"] });
    expect(callAt(calls, 1).method).toBe("POST");
  });

  test("startPipeline and stopPipeline use PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipeline: { Status: "STARTING" } }));
    const client = new OsisClient({ fetch });

    await client.startPipeline("my-pipeline");
    await client.stopPipeline("my-pipeline");

    expect(callAt(calls, 0).method).toBe("PUT");
    expect(callAt(calls, 0).url).toBe(`${BASE}/2022-01-01/osis/startPipeline/my-pipeline`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/2022-01-01/osis/stopPipeline/my-pipeline`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ isValid: true });
    });
    const client = new OsisClient({ fetch, maxRetries: 2 });

    const res = await client.validatePipeline({ PipelineConfigurationBody: "version: 2\n" });

    expect(res.isValid).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("throws OsisApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new OsisClient({ fetch });

    let caught: unknown;
    try {
      await client.deletePipeline("my-pipeline");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OsisApiError);
    const apiError = caught as OsisApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new OsisClient({ fetch, maxRetries: 1 });

    await expect(client.getPipeline("my-pipeline")).rejects.toBeInstanceOf(OsisApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OsisClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getPipelineBlueprint("S3ScanLogs")).rejects.toThrow();
  });

  test("refuses to send a request to a foreign origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/2022-01-01/osis/../../etc/passwd")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/2022-01-01/osis/listPipelines")).toBe(
      `${BASE}/2022-01-01/osis/listPipelines`
    );
  });

  test("encodePathSegment rejects separators and traversal", () => {
    expect(encodePathSegment("my-pipeline")).toBe("my-pipeline");
    expect(() => encodePathSegment("")).toThrow();
    expect(() => encodePathSegment("a/b")).toThrow();
    expect(() => encodePathSegment("..")).toThrow();
    expect(() => encodePathSegment("a\r\nb")).toThrow();
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every declared endpoint is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = concretePath(endpoint.path);
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 14 unique operations covering every spec method", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(14);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST", "PUT"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/2022-01-01/osis/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("path templates only use placeholders that concretePath knows", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const path = concretePath(endpoint.path);
      expect(path.includes("{")).toBe(false);
      expect(path.includes("#")).toBe(false);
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
    expect(findTool("GetPipeline")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetPipeline")?.inputSchema.safeParse({ PipelineName: "AB" }).success).toBe(
      false
    );
    expect(
      findTool("GetPipeline")?.inputSchema.safeParse({ PipelineName: "my-pipeline" }).success
    ).toBe(true);
    expect(findTool("ListPipelines")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ arn: "nope" }).success).toBe(
      false
    );
    expect(
      findTool("CreatePipeline")?.inputSchema.safeParse({
        PipelineName: "my-pipeline",
        MinUnits: 1,
        MaxUnits: 2,
        PipelineConfigurationBody: "version: 2\n",
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Blueprint: { BlueprintName: "S3ScanLogs", PipelineConfigurationBody: "version: 2" } })
    );
    const client = new OsisClient({ fetch });

    const res = await callTool("GetPipelineBlueprint", { BlueprintName: "S3ScanLogs" }, client);

    const blueprint = (res as { Blueprint?: { BlueprintName?: string } }).Blueprint;
    expect(blueprint?.BlueprintName).toBe("S3ScanLogs");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2022-01-01/osis/getPipelineBlueprint/S3ScanLogs`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OsisClient({ fetch });

    await expect(callTool("GetPipeline", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("UpdatePipeline forwards only the provided fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipeline: { MaxUnits: 4 } }));
    const client = new OsisClient({ fetch });

    await callTool("UpdatePipeline", { PipelineName: "my-pipeline", MaxUnits: 4 }, client);

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2022-01-01/osis/updatePipeline/my-pipeline`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ MaxUnits: 4 });
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
