import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  SDK_ENDPOINTS,
  TextractApiError,
  TextractClient,
  appendQuery,
  createClient,
  endpointFor,
  pathFor,
  regionEndpoint,
  resolveSameOrigin,
  targetFor,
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

const BASE = "https://textract.us-east-1.amazonaws.com";
const DOCUMENT = { S3Object: { Bucket: "my-bucket", Name: "invoice.pdf" } };

describe("TextractClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://textract.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl(pathFor("AnalyzeDocument"))).toBe(
      `${BASE}/#X-Amz-Target=Textract.AnalyzeDocument`
    );
    expect(new TextractClient({ region: "eu-west-1" }).buildUrl("/x")).toBe(
      "https://textract.eu-west-1.amazonaws.com/x"
    );
  });

  test("analyzeDocument POSTs the body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Blocks: [{ BlockType: "LINE", Text: "hello" }], DocumentMetadata: { Pages: 1 } })
    );
    const client = new TextractClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 test" },
    });

    const res = await client.analyzeDocument({
      Document: DOCUMENT,
      FeatureTypes: ["TABLES", "FORMS"],
    });

    expect(res.Blocks?.[0]?.Text).toBe("hello");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Textract.AnalyzeDocument`);
    expect(call.headers.get("X-Amz-Target")).toBe("Textract.AnalyzeDocument");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Document: DOCUMENT,
      FeatureTypes: ["TABLES", "FORMS"],
    });
  });

  test("detectDocumentText, analyzeExpense and analyzeID hit their own targets", async () => {
    const { fetch, calls } = mockFetch(() => json({ Blocks: [], ExpenseDocuments: [] }));
    const client = new TextractClient({ fetch });

    await client.detectDocumentText({ Document: DOCUMENT });
    await client.analyzeExpense({ Document: DOCUMENT });
    await client.analyzeID({ DocumentPages: [DOCUMENT] });

    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=Textract.DetectDocumentText`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/#X-Amz-Target=Textract.AnalyzeExpense`);
    expect(callAt(calls, 2).url).toBe(`${BASE}/#X-Amz-Target=Textract.AnalyzeID`);
    expect(JSON.parse(callAt(calls, 2).body ?? "{}")).toEqual({ DocumentPages: [DOCUMENT] });
  });

  test("getDocumentAnalysis sends only the pagination fields that were provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobStatus: "SUCCEEDED", NextToken: "n-2" }));
    const client = new TextractClient({ fetch });

    const res = await client.getDocumentAnalysis({ JobId: "job-1", MaxResults: 10 });

    expect(res.JobStatus).toBe("SUCCEEDED");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ JobId: "job-1", MaxResults: 10 });
    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=Textract.GetDocumentAnalysis`);
  });

  test("startDocumentAnalysis POSTs the job configuration", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "job-9" }));
    const client = new TextractClient({ fetch });

    const res = await client.startDocumentAnalysis({
      DocumentLocation: { S3Object: { Bucket: "my-bucket", Name: "doc.pdf" } },
      FeatureTypes: ["FORMS"],
      JobTag: "tax-form",
    });

    expect(res.JobId).toBe("job-9");
    const body = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(body.JobTag).toBe("tax-form");
    expect(body.FeatureTypes).toEqual(["FORMS"]);
    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=Textract.StartDocumentAnalysis`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ JobId: "job-2" });
    });
    const client = new TextractClient({ fetch, maxRetries: 2 });

    const res = await client.startLendingAnalysis({
      DocumentLocation: { S3Object: { Bucket: "my-bucket", Name: "packet.pdf" } },
    });

    expect(res.JobId).toBe("job-2");
    expect(calls).toHaveLength(2);
  });

  test("throws TextractApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParameterException", message: "bad parameter" }, 480)
    );
    const client = new TextractClient({ fetch });

    let caught: unknown;
    try {
      await client.detectDocumentText({ Document: DOCUMENT });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TextractApiError);
    const apiError = caught as TextractApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("bad parameter");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new TextractClient({ fetch, maxRetries: 1 });

    await expect(client.getExpenseAnalysis({ JobId: "job-1" })).rejects.toBeInstanceOf(
      TextractApiError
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
    const client = new TextractClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.analyzeID({ DocumentPages: [DOCUMENT] })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TextractClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getLendingAnalysisSummary({ JobId: "job-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });
});

describe("query helper", () => {
  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/p", { JobId: undefined })).toBe("/p");
    expect(appendQuery("/p", { JobId: "j" })).toBe("/p?JobId=j");
    expect(appendQuery("/p?x=0#f", { NextToken: "n" })).toBe("/p?x=0&NextToken=n#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation with its real method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /#X-Amz-Target=Textract.AnalyzeDocument")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.AnalyzeExpense")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.AnalyzeID")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.DetectDocumentText")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.GetDocumentAnalysis")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.GetDocumentTextDetection")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.GetExpenseAnalysis")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.GetLendingAnalysis")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.GetLendingAnalysisSummary")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.StartDocumentAnalysis")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.StartDocumentTextDetection")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.StartExpenseAnalysis")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=Textract.StartLendingAnalysis")).toBe(true);
  });

  test("endpointFor resolves operations and rejects unknown ones", () => {
    expect(endpointFor("AnalyzeDocument")).toEqual({
      method: "POST",
      path: "/#X-Amz-Target=Textract.AnalyzeDocument",
      operationId: "AnalyzeDocument",
    });
    expect(targetFor("AnalyzeID")).toBe("Textract.AnalyzeID");
    expect(() => endpointFor("Missing" as "AnalyzeDocument")).toThrow(/Unknown operation/);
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

  test("input schemas are strict and reject invalid payloads", () => {
    expect(findTool("AnalyzeDocument")?.inputSchema.safeParse({ Document: DOCUMENT }).success).toBe(
      false
    );
    expect(
      findTool("AnalyzeDocument")?.inputSchema.safeParse({
        document: DOCUMENT,
        featureTypes: ["TABLES"],
      }).success
    ).toBe(true);
    expect(
      findTool("AnalyzeDocument")?.inputSchema.safeParse({
        document: DOCUMENT,
        featureTypes: ["TABLES"],
        unexpected: 1,
      }).success
    ).toBe(false);
    expect(findTool("AnalyzeDocument")?.inputSchema.safeParse({ document: {} }).success).toBe(false);
    expect(
      findTool("GetDocumentAnalysis")?.inputSchema.safeParse({ jobId: "not valid!" }).success
    ).toBe(false);
    expect(findTool("GetDocumentAnalysis")?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(
      false
    );
    expect(
      findTool("StartExpenseAnalysis")?.inputSchema.safeParse({ documentLocation: {} }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Blocks: [{ BlockType: "WORD", Text: "total" }], DocumentMetadata: { Pages: 2 } })
    );
    const client = new TextractClient({ fetch });

    const res = await callTool(
      "AnalyzeDocument",
      { document: DOCUMENT, featureTypes: ["FORMS"] },
      client
    );

    expect((res as { DocumentMetadata?: { Pages?: number } }).DocumentMetadata?.Pages).toBe(2);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Textract.AnalyzeDocument`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Document: DOCUMENT,
      FeatureTypes: ["FORMS"],
    });
  });

  test("handler executes a job-scoped SDK call with pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobStatus: "IN_PROGRESS", NextToken: "n-3" }));
    const client = new TextractClient({ fetch });

    const res = await callTool(
      "GetDocumentTextDetection",
      { jobId: "job-7", maxResults: 5, nextToken: "n-2" },
      client
    );

    expect((res as { NextToken?: string }).NextToken).toBe("n-3");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      JobId: "job-7",
      MaxResults: 5,
      NextToken: "n-2",
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TextractClient({ fetch });

    await expect(callTool("AnalyzeExpense", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
