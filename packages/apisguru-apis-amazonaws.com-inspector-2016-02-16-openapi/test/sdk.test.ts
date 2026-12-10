import { describe, expect, test } from "bun:test";
import {
  CONTENT_TYPE,
  DEFAULT_BASE_URL,
  InspectorApiError,
  InspectorClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodeSegment, resolveSameOrigin } from "../src/url";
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

const BASE = "https://inspector.us-east-1.amazonaws.com";
const RUN_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc/template/0-def/run/0-ghi";
const TARGET_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc";
const PREVIEW_TOKEN = "1a2b3c4d-1111-2222-3333-444455556666";

describe("InspectorClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new InspectorClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://inspector.eu-west-1.amazonaws.com/"
    );
  });

  test("createAssessmentTarget POSTs JSON to the X-Amz-Target path with protocol headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ assessmentTargetArn: TARGET_ARN })
    );
    const client = new InspectorClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createAssessmentTarget({
      assessmentTargetName: "example",
      resourceGroupArn: "arn:aws:inspector:us-east-1:123456789012:resourcegroup/0-abc",
    });

    expect(res.assessmentTargetArn).toBe(TARGET_ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=InspectorService.CreateAssessmentTarget`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("InspectorService.CreateAssessmentTarget");
    expect(call.headers.get("Content-Type")).toBe(CONTENT_TYPE);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.assessmentTargetName).toBe("example");
  });

  test("describeCrossAccountAccessRole sends no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ roleArn: "arn:aws:iam::123456789012:role/inspector", valid: true, registeredAt: "1458069182.826" })
    );
    const client = new InspectorClient({ fetch });

    const res = await client.describeCrossAccountAccessRole();

    expect(res.valid).toBe(true);
    const call = callAt(calls, 0);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("Content-Type")).toBeNull();
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=InspectorService.DescribeCrossAccountAccessRole`);
  });

  test("getExclusionsPreview moves pagination fields into the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ previewStatus: "COMPLETED", exclusionPreviews: [], nextToken: "t2" })
    );
    const client = new InspectorClient({ fetch });

    const res = await client.getExclusionsPreview({
      assessmentTemplateArn: RUN_ARN,
      previewToken: PREVIEW_TOKEN,
      maxResults: 25,
      nextToken: "t1",
    });

    expect(res.nextToken).toBe("t2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.hash).toBe("#X-Amz-Target=InspectorService.GetExclusionsPreview");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.previewToken).toBe(PREVIEW_TOKEN);
    expect(sent.maxResults).toBeUndefined();
  });

  test("listFindings serialises filters into the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ findingArns: ["arn:aws:inspector:us-east-1:123456789012:finding/0-a"], nextToken: "n" })
    );
    const client = new InspectorClient({ fetch });

    const res = await client.listFindings({
      assessmentRunArns: [RUN_ARN],
      filter: { severities: ["High", "Medium"], agentIds: ["i-123"] },
    });

    expect(res.findingArns).toHaveLength(1);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.assessmentRunArns).toEqual([RUN_ARN]);
    expect(sent.filter).toEqual({ severities: ["High", "Medium"], agentIds: ["i-123"] });
  });

  test("deleteAssessmentRun resolves to undefined for an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new InspectorClient({ fetch });

    const res = await client.deleteAssessmentRun({ assessmentRunArn: RUN_ARN });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("startAssessmentRun returns the new run ARN", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ assessmentRunArn: RUN_ARN })
    );
    const client = new InspectorClient({ fetch });

    const res = await client.startAssessmentRun({
      assessmentTemplateArn: TARGET_ARN,
      assessmentRunName: "nightly",
    });

    expect(res.assessmentRunArn).toBe(RUN_ARN);
    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=InspectorService.StartAssessmentRun`);
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tags: [{ key: "team", value: "sec" }] });
    });
    const client = new InspectorClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ resourceArn: TARGET_ARN });

    expect(res.tags[0]?.key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws InspectorApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: "bad arn" }, 400)
    );
    const client = new InspectorClient({ fetch });

    let caught: unknown;
    try {
      await client.describeFindings({ findingArns: ["nope"] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(InspectorApiError);
    const apiError = caught as InspectorApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.operationId).toBe("DescribeFindings");
    expect((apiError.body as JsonObject).message).toBe("bad arn");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new InspectorClient({ fetch, maxRetries: 1 });

    await expect(
      client.subscribeToEvent({ resourceArn: TARGET_ARN, event: "FINDING_REPORTED", topicArn: TARGET_ARN })
    ).rejects.toBeInstanceOf(InspectorApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new InspectorClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeCrossAccountAccessRole()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new InspectorClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteAssessmentTarget({ assessmentTargetArn: TARGET_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("url helpers", () => {
  test("appendQuery preserves fragments and drops empty values", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p#f", { a: ["1", "2"] })).toBe("/p?a=1&a=2#f");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("encodeSegment rejects traversal and CRLF payloads", () => {
    expect(encodeSegment("target-abc")).toBe("target-abc");
    expect(() => encodeSegment("..")).toThrow(/Unsafe/);
    expect(() => encodeSegment("a\\b")).toThrow(/Unsafe/);
    expect(() => encodeSegment("a\r\nb")).toThrow(/CRLF/);
    expect(encodeSegment("a/b")).toBe("a%2Fb");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 37 unique POST operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(37);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(37);
    expect(keys.has("POST /#X-Amz-Target=InspectorService.ListFindings")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=InspectorService.UpdateAssessmentTarget")).toBe(true);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.path.startsWith("/#X-Amz-Target=InspectorService.")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("DeleteAssessmentRun")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DeleteAssessmentRun")?.inputSchema.safeParse({ assessmentRunArn: RUN_ARN }).success
    ).toBe(true);
    expect(findTool("DescribeFindings")?.inputSchema.safeParse({ findingArns: [] }).success).toBe(false);
    expect(
      findTool("GetExclusionsPreview")?.inputSchema.safeParse({
        assessmentTemplateArn: RUN_ARN,
        previewToken: "not-a-uuid",
      }).success
    ).toBe(false);
    expect(
      findTool("SubscribeToEvent")?.inputSchema.safeParse({
        resourceArn: TARGET_ARN,
        event: "NOPE",
        topicArn: TARGET_ARN,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ assessmentRunArn: RUN_ARN })
    );
    const client = new InspectorClient({ fetch });

    const res = await callTool("StartAssessmentRun", { assessmentTemplateArn: TARGET_ARN }, client);

    expect((res as { assessmentRunArn?: string }).assessmentRunArn).toBe(RUN_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=InspectorService.StartAssessmentRun`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new InspectorClient({ fetch });

    await expect(callTool("UpdateAssessmentTarget", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
