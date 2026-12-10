import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ElasticTranscoderApiError,
  ElasticTranscoderClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://elastictranscoder.us-east-1.amazonaws.com";
const PIPELINE_ID = "1620665862771-gcwvn7";
const JOB_ID = "1620665862771-abcd12";

describe("URL helpers", () => {
  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/2012-09-25/jobs/{Id}", { Id: JOB_ID })).toBe(`/2012-09-25/jobs/${JOB_ID}`);
    expect(fillPath("/2012-09-25/pipelines/{Id}", { Id: "a b" })).toBe(
      "/2012-09-25/pipelines/a%20b"
    );
    expect(() => fillPath("/2012-09-25/jobs/{Id}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control characters", () => {
    expect(encodePathParam(PIPELINE_ID)).toBe(PIPELINE_ID);
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values", () => {
    expect(appendQuery("/2012-09-25/pipelines", { Ascending: undefined })).toBe(
      "/2012-09-25/pipelines"
    );
    expect(appendQuery("/2012-09-25/pipelines", { Ascending: "true", PageToken: "t1" })).toBe(
      "/2012-09-25/pipelines?Ascending=true&PageToken=t1"
    );
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/2012-09-25/jobs")).toBe(`${BASE}/2012-09-25/jobs`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("ElasticTranscoderClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2012-09-25/jobs")).toBe(`${BASE}/2012-09-25/jobs`);
    expect(new ElasticTranscoderClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://elastictranscoder.eu-west-1.amazonaws.com/"
    );
  });

  test("readPipeline GETs the path with the pipeline id", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipeline: { Id: PIPELINE_ID } }));
    const client = new ElasticTranscoderClient({ fetch });

    const res = await client.readPipeline(PIPELINE_ID);

    expect(res.Pipeline?.Id).toBe(PIPELINE_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/2012-09-25/pipelines/${PIPELINE_ID}`);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Target")).toBe("ElasticTranscoder_20120925");
  });

  test("createJob POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Job: { Id: JOB_ID } }, 201));
    const client = new ElasticTranscoderClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });

    const res = await client.createJob({ PipelineId: PIPELINE_ID, Outputs: [{ Key: "out.mp4" }] });

    expect(res.Job?.Id).toBe(JOB_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe("/2012-09-25/jobs");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.PipelineId).toBe(PIPELINE_ID);
  });

  test("cancelJob DELETEs the job resource", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 202));
    const client = new ElasticTranscoderClient({ fetch });

    await client.cancelJob(JOB_ID);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(new URL(call.url).pathname).toBe(`/2012-09-25/jobs/${JOB_ID}`);
  });

  test("updatePipelineStatus POSTs the status body to the status sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipeline: { Status: "Paused" } }));
    const client = new ElasticTranscoderClient({ fetch });

    const res = await client.updatePipelineStatus(PIPELINE_ID, { Status: "Paused" });

    expect(res.Pipeline?.Status).toBe("Paused");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(`/2012-09-25/pipelines/${PIPELINE_ID}/status`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Status: "Paused" });
  });

  test("listJobsByPipeline sends Ascending and PageToken as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Jobs: [] }));
    const client = new ElasticTranscoderClient({ fetch });

    const res = await client.listJobsByPipeline(PIPELINE_ID, {
      Ascending: "true",
      PageToken: JOB_ID,
    });

    expect(res.Jobs).toEqual([]);
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/2012-09-25/jobsByPipeline/${PIPELINE_ID}`);
    expect(url.searchParams.get("Ascending")).toBe("true");
    expect(url.searchParams.get("PageToken")).toBe(JOB_ID);
  });

  test("listJobsByStatus encodes the status in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Jobs: [{ Id: JOB_ID }] }));
    const client = new ElasticTranscoderClient({ fetch });

    const res = await client.listJobsByStatus("Complete");

    expect(res.Jobs).toHaveLength(1);
    expect(new URL(callAt(calls, 0).url).pathname).toBe("/2012-09-25/jobsByStatus/Complete");
  });

  test("testRole POSTs the role test payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ Success: "true", Messages: [] }));
    const client = new ElasticTranscoderClient({ fetch });

    const res = await client.testRole({
      Role: "arn:aws:iam::123456789012:role/TranscoderRole",
      InputBucket: "in-bucket",
      OutputBucket: "out-bucket",
      Topics: [],
    });

    expect(res.Success).toBe("true");
    expect(new URL(callAt(calls, 0).url).pathname).toBe("/2012-09-25/roleTests");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Pipelines: [] });
    });
    const client = new ElasticTranscoderClient({ fetch, maxRetries: 2 });

    const res = await client.listPipelines();

    expect(res.Pipelines).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ElasticTranscoderApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad preset" }, 400));
    const client = new ElasticTranscoderClient({ fetch });

    let caught: unknown;
    try {
      await client.readPreset(PIPELINE_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ElasticTranscoderApiError);
    const apiError = caught as ElasticTranscoderApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad preset");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ElasticTranscoderClient({ fetch, maxRetries: 1 });

    await expect(client.listPresets()).rejects.toBeInstanceOf(ElasticTranscoderApiError);
    expect(calls).toHaveLength(2);
  });

  test("every endpoint resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{[^}]+\}/g, PIPELINE_ID);
      expect(new URL(client.buildUrl(concrete)).origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 17 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(17);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/2012-09-25/")).toBe(true);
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
    expect(findTool("ReadJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("ReadJob")?.inputSchema.safeParse({ id: "not-an-id" }).success).toBe(false);
    expect(findTool("ReadJob")?.inputSchema.safeParse({ id: JOB_ID }).success).toBe(true);
    expect(
      findTool("UpdatePipelineStatus")?.inputSchema.safeParse({ id: PIPELINE_ID }).success
    ).toBe(false);
    expect(
      findTool("UpdatePipelineStatus")?.inputSchema.safeParse({ id: PIPELINE_ID, Status: "Broken" })
        .success
    ).toBe(false);
    expect(
      findTool("UpdatePipelineStatus")?.inputSchema.safeParse({ id: PIPELINE_ID, Status: "Paused" })
        .success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Pipeline: { Id: PIPELINE_ID } }));
    const client = new ElasticTranscoderClient({ fetch });

    const res = await callTool("ReadPipeline", { id: PIPELINE_ID }, client);

    expect((res as { Pipeline?: { Id?: string } }).Pipeline?.Id).toBe(PIPELINE_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/2012-09-25/pipelines/${PIPELINE_ID}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ElasticTranscoderClient({ fetch });

    await expect(callTool("CreatePipeline", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
