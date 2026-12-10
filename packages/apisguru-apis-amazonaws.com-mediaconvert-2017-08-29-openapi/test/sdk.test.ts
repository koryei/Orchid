import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MediaConvertApiError,
  MediaConvertClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  resolveSameOrigin,
  toQueryString,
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

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://mediaconvert.us-east-1.amazonaws.com";
const ARN = "arn:aws:acm:us-east-1:123456789012:certificate/12345678-1234-1234-1234-123456789012";

describe("MediaConvertClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2017-08-29/queues")).toBe(`${BASE}/2017-08-29/queues`);
    expect(new MediaConvertClient({ region: "eu-west-1" }).buildUrl("/2017-08-29/jobs")).toBe(
      "https://mediaconvert.eu-west-1.amazonaws.com/2017-08-29/jobs"
    );
  });

  test("createJob POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Job: { Id: "job-1" } }, 201));
    const client = new MediaConvertClient({ fetch, headers: { Authorization: "sig" } });

    const res = await client.createJob({ role: "arn:aws:iam::1:role/mc", settings: {} });

    expect((res.Job as JsonObject).Id).toBe("job-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2017-08-29/jobs`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("sig");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      role: "arn:aws:iam::1:role/mc",
      settings: {},
    });
  });

  test("getJob and cancelJob share the templated path with an encoded id", async () => {
    const { fetch, calls } = mockFetch(() => json({ Job: { Id: "a/b" } }));
    const client = new MediaConvertClient({ fetch });

    await client.getJob("a/b");
    await client.cancelJob("a/b");

    expect(callAt(calls, 0).url).toBe(`${BASE}/2017-08-29/jobs/a%2Fb`);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 1).method).toBe("DELETE");
    expect(callAt(calls, 1).body).toBeUndefined();
  });

  test("listJobs serializes query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Jobs: [], NextToken: "n2" }));
    const client = new MediaConvertClient({ fetch });

    const res = await client.listJobs({ maxResults: 5, nextToken: "n1", order: "DESCENDING" });

    expect(res.NextToken).toBe("n2");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/2017-08-29/jobs?maxResults=5&nextToken=n1&order=DESCENDING`
    );
  });

  test("updateQueue sends a PUT with the queue name in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Queue: { Name: "q1", Status: "PAUSED" } }));
    const client = new MediaConvertClient({ fetch });

    const res = await client.updateQueue("q1", { status: "PAUSED" });

    expect((res.Queue as JsonObject).Status).toBe("PAUSED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2017-08-29/queues/q1`);
    expect(call.method).toBe("PUT");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ status: "PAUSED" });
  });

  test("untagResource targets the tags path of one ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaConvertClient({ fetch });

    await client.untagResource(ARN, { tagKeys: ["team"] });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2017-08-29/tags/${encodeURIComponent(ARN)}`);
    expect(call.method).toBe("PUT");
  });

  test("retries a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Policy: { HttpInputs: "ALLOWED" } });
    });
    const client = new MediaConvertClient({ fetch, maxRetries: 2 });

    const res = await client.getPolicy();

    expect((res.Policy as JsonObject).HttpInputs).toBe("ALLOWED");
    expect(calls).toHaveLength(2);
  });

  test("throws MediaConvertApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "bad request", code: "BadRequestException" }, 400)
    );
    const client = new MediaConvertClient({ fetch });

    let caught: unknown;
    try {
      await client.getPreset("nope");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MediaConvertApiError);
    const apiError = caught as MediaConvertApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("BadRequestException");
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("gives up on a persistent 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new MediaConvertClient({ fetch, maxRetries: 1 });

    await expect(client.describeEndpoints()).rejects.toBeInstanceOf(MediaConvertApiError);
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaConvertClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteQueue("q1")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/2017-08-29/policy")).toBe(`${BASE}/2017-08-29/policy`);
    expect(fillPath("/2017-08-29/tags/{arn}", { arn: ARN })).toBe(
      `/2017-08-29/tags/${encodeURIComponent(ARN)}`
    );
    expect(toQueryString({ a: undefined, b: "", c: 2 })).toBe("c=2");
  });

  test("every declared endpoint is dispatchable on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = endpoint.path.replace(/\{\w+\}/g, "x");
      expect(new URL(client.buildUrl(path)).origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 28 unique operations across 14 OpenAPI paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(28);
    const paths = new Set(SDK_ENDPOINTS.map((e) => e.path));
    expect(paths.size).toBe(14);
    expect(SDK_ENDPOINTS.find((e) => e.operationId === "AssociateCertificate")?.method).toBe("POST");
    expect(OPERATIONS.DeletePolicy.path).toBe("/2017-08-29/policy");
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
    expect(listTools()).toHaveLength(MCP_TOOLS.length);
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("CreateJob")?.inputSchema.safeParse({ role: "r" }).success).toBe(false);
    expect(findTool("CreateJob")?.inputSchema.safeParse({ role: "r", settings: {} }).success).toBe(
      true
    );
    expect(findTool("GetJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("ListQueues")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("ListQueues")?.inputSchema.safeParse({ maxResults: 10 }).success).toBe(true);
    expect(findTool("TagResource")?.inputSchema.safeParse({ arn: ARN }).success).toBe(false);
    expect(findTool("DeleteJobTemplate")?.inputSchema.safeParse({ name: "bad name!" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Queues: [{ Name: "q1" }] }));
    const client = new MediaConvertClient({ fetch });

    const res = (await callTool("ListQueues", { maxResults: 2, listBy: "NAME" }, client)) as {
      Queues?: Array<{ Name?: string }>;
    };

    expect(res.Queues?.[0]?.Name).toBe("q1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/2017-08-29/queues?maxResults=2&listBy=NAME`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaConvertClient({ fetch });

    await expect(callTool("GetPreset", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
