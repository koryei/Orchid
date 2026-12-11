import { describe, expect, test } from "bun:test";
import {
  ComprehendApiError,
  ComprehendClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  encodePathParam,
  fillPath,
  resolveSameOrigin,
  signRequest,
  splitTemplate,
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

function sentBody(call: RecordedCall): JsonObject {
  return JSON.parse(call.body ?? "{}") as JsonObject;
}

const BASE = "https://comprehend.us-east-1.amazonaws.com";

describe("URL helpers", () => {
  test("splitTemplate separates a documented fragment into query keys", () => {
    expect(splitTemplate("/finding/{id}#analyzerArn&resourceArn")).toEqual({
      path: "/finding/{id}",
      fragmentKeys: ["analyzerArn", "resourceArn"],
    });
    expect(splitTemplate("/")).toEqual({ path: "/", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/jobs/{jobId}", { jobId: "j-1" })).toBe("/jobs/j-1");
    expect(() => fillPath("/jobs/{jobId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control characters", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/", { NextToken: undefined, MaxResults: undefined })).toBe("/");
    expect(appendQuery("/", { MaxResults: 5 })).toBe("/?MaxResults=5");
    expect(appendQuery("/tags", { keys: ["a", "b"] })).toBe("/tags?keys=a&keys=b");
    expect(appendQuery("/#X-Amz-Target=A.B", { MaxResults: 2 })).toBe("/?MaxResults=2#X-Amz-Target=A.B");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("ComprehendClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new ComprehendClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://comprehend.eu-west-1.amazonaws.com/"
    );
  });

  test("detectSentiment POSTs the text to the documented target path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Sentiment: "POSITIVE", SentimentScore: { Positive: 0.99 } })
    );
    const client = new ComprehendClient({ fetch });

    const res = await client.detectSentiment({ Text: "I love this", LanguageCode: "en" });

    expect(res.Sentiment).toBe("POSITIVE");
    expect(res.SentimentScore?.Positive).toBe(0.99);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Comprehend_20171127.DetectSentiment`);
    expect(call.headers.get("X-Amz-Target")).toBe("Comprehend_20171127.DetectSentiment");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(sentBody(call).Text).toBe("I love this");
  });

  test("detectDominantLanguage returns the ranked languages", async () => {
    const { fetch } = mockFetch(() =>
      json({ Languages: [{ LanguageCode: "en", Score: 0.98 }, { LanguageCode: "es", Score: 0.02 }] })
    );
    const client = new ComprehendClient({ fetch });

    const res = await client.detectDominantLanguage({ Text: "hello world, this is English" });

    expect(res.Languages?.[0]?.LanguageCode).toBe("en");
    expect(res.Languages?.length).toBe(2);
  });

  test("detectEntities forwards optional document reader configuration", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Entities: [{ Text: "Seattle", Type: "LOCATION", Score: 0.9 }] })
    );
    const client = new ComprehendClient({ fetch });

    const res = await client.detectEntities({
      Text: "I live in Seattle",
      LanguageCode: "en",
      DocumentReaderConfig: { DocumentReadAction: "TEXTRACT_DETECT_DOCUMENT_TEXT" },
    });

    expect(res.Entities?.[0]?.Type).toBe("LOCATION");
    const sent = sentBody(callAt(calls, 0));
    expect((sent.DocumentReaderConfig as JsonObject).DocumentReadAction).toBe(
      "TEXTRACT_DETECT_DOCUMENT_TEXT"
    );
  });

  test("detectPiiEntities returns typed PII entities", async () => {
    const { fetch } = mockFetch(() => json({ Entities: [{ Type: "EMAIL", Score: 0.99 }] }));
    const client = new ComprehendClient({ fetch });

    const res = await client.detectPiiEntities({ Text: "mail me@example.com", LanguageCode: "en" });

    expect(res.Entities?.[0]?.Type).toBe("EMAIL");
  });

  test("detectSyntax returns tokens with part of speech", async () => {
    const { fetch } = mockFetch(() =>
      json({ SyntaxTokens: [{ TokenId: 1, Text: "run", PartOfSpeech: { Tag: "VERB", Score: 0.8 } }] })
    );
    const client = new ComprehendClient({ fetch });

    const res = await client.detectSyntax({ Text: "run", LanguageCode: "en" });

    expect(res.SyntaxTokens?.[0]?.PartOfSpeech?.Tag).toBe("VERB");
  });

  test("batchDetectEntities sends the whole text list", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ResultList: [{ Index: 0 }], ErrorList: [{ Index: 1, ErrorCode: "1" }] })
    );
    const client = new ComprehendClient({ fetch });

    const res = await client.batchDetectEntities({
      TextList: ["first document", "second document"],
      LanguageCode: "en",
    });

    expect(res.ResultList?.length).toBe(1);
    expect(res.ErrorList?.[0]?.ErrorCode).toBe("1");
    expect(sentBody(callAt(calls, 0)).TextList).toEqual(["first document", "second document"]);
  });

  test("describeSentimentDetectionJob sends the job id in the body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ SentimentDetectionJobProperties: { JobId: "j-1", JobStatus: "COMPLETED" } })
    );
    const client = new ComprehendClient({ fetch });

    const res = await client.describeSentimentDetectionJob({ JobId: "j-1" });

    expect((res["SentimentDetectionJobProperties"] as JsonObject).JobStatus).toBe("COMPLETED");
    expect(sentBody(callAt(calls, 0)).JobId).toBe("j-1");
  });

  test("listDocumentClassifiers forwards pagination as query and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ DocumentClassifierPropertiesList: [], NextToken: "t2" }));
    const client = new ComprehendClient({ fetch });

    const res = await client.listDocumentClassifiers({ MaxResults: 10, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toContain("MaxResults=10");
    expect(call.url).toContain("NextToken=t1");
    expect(sentBody(call).MaxResults).toBe(10);
  });

  test("startEntitiesDetectionJob returns the created job id", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "j-9", JobStatus: "SUBMITTED" }));
    const client = new ComprehendClient({ fetch });

    const res = await client.startEntitiesDetectionJob({
      InputDataConfig: { S3Uri: "s3://in-bucket/docs/" },
      OutputDataConfig: { S3Uri: "s3://out-bucket/" },
      DataAccessRoleArn: "arn:aws:iam::123456789012:role/cm",
      LanguageCode: "en",
    });

    expect(res.JobId).toBe("j-9");
    const sent = sentBody(callAt(calls, 0));
    expect(sent.LanguageCode).toBe("en");
    expect((sent.InputDataConfig as JsonObject).S3Uri).toBe("s3://in-bucket/docs/");
  });

  test("stopEntitiesDetectionJob reports the stop request", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "j-1", JobStatus: "STOP_REQUESTED" }));
    const client = new ComprehendClient({ fetch });

    const res = await client.stopEntitiesDetectionJob({ JobId: "j-1" });

    expect(res.JobStatus).toBe("STOP_REQUESTED");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "Comprehend_20171127.StopEntitiesDetectionJob"
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ TopicsDetectionJobPropertiesList: [] });
    });
    const client = new ComprehendClient({ fetch, maxRetries: 2 });

    const res = await client.listTopicsDetectionJobs();

    expect(res["TopicsDetectionJobPropertiesList"]).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ComprehendApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad text" }, 400)
    );
    const client = new ComprehendClient({ fetch });

    let caught: unknown;
    try {
      await client.detectKeyPhrases({ Text: "x", LanguageCode: "en" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ComprehendApiError);
    const apiError = caught as ComprehendApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad text");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ComprehendClient({ fetch, maxRetries: 1 });

    await expect(client.detectSentiment({ Text: "x", LanguageCode: "en" })).rejects.toBeInstanceOf(
      ComprehendApiError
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
    const client = new ComprehendClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.detectDominantLanguage({ Text: "x" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ComprehendClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.detectEntities({ Text: "x" })).rejects.toThrow();
  });

  test("signs requests with SigV4 when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ Sentiment: "NEUTRAL" }));
    const client = new ComprehendClient({
      fetch,
      region: "us-east-1",
      credentials: { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret", sessionToken: "sess" },
    });

    await client.detectSentiment({ Text: "x", LanguageCode: "en" });

    const call = callAt(calls, 0);
    expect(call.headers.get("Authorization")).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    expect(call.headers.get("X-Amz-Content-Sha256")).toMatch(/^[0-9a-f]{64}$/);
  });

  test("signRequest is deterministic for a fixed timestamp", async () => {
    const options = {
      method: "POST",
      url: `${BASE}/`,
      region: "us-east-1",
      target: "Comprehend_20171127.DetectPiiEntities",
      body: '{"Text":"x"}',
      credentials: { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret" },
      now: new Date("2020-01-01T00:00:00Z"),
    };
    const headers = await signRequest(options);
    const again = await signRequest(options);
    expect(headers.Authorization).toBe(again.Authorization);
    expect(headers["X-Amz-Date"]).toBe("20200101T000000Z");
    expect(headers["X-Amz-Credential"]).toContain("20200101/us-east-1/comprehend/aws4_request");
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 84 unique POST operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(84);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(84);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=Comprehend_20171127.")).toBe(true);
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
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(10);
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
    expect(findTool("DetectSentiment")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DetectSentiment")?.inputSchema.safeParse({ Text: "x" }).success).toBe(false);
    expect(
      findTool("DetectSentiment")?.inputSchema.safeParse({ Text: "x", LanguageCode: "en" }).success
    ).toBe(true);
    expect(
      findTool("DetectSentiment")?.inputSchema.safeParse({ Text: "", LanguageCode: "en" }).success
    ).toBe(false);
    expect(findTool("DescribeEndpoint")?.inputSchema.safeParse({ EndpointArn: "" }).success).toBe(
      false
    );
    expect(
      findTool("StartKeyPhrasesDetectionJob")?.inputSchema.safeParse({
        InputDataConfig: { S3Uri: "s3://in-bucket/docs/" },
        OutputDataConfig: { S3Uri: "s3://out-bucket/" },
        DataAccessRoleArn: "arn:aws:iam::123456789012:role/cm",
        LanguageCode: "en",
      }).success
    ).toBe(true);
    expect(
      findTool("StartKeyPhrasesDetectionJob")?.inputSchema.safeParse({
        InputDataConfig: { S3Uri: "s3://in-bucket/docs/" },
        OutputDataConfig: { S3Uri: "s3://out-bucket/" },
        DataAccessRoleArn: "arn:aws:iam::123456789012:role/cm",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ KeyPhrases: [{ Text: "invoice", Score: 0.9 }] })
    );
    const client = new ComprehendClient({ fetch });

    const res = await callTool("DetectKeyPhrases", { Text: "send the invoice", LanguageCode: "en" }, client);

    expect((res as { KeyPhrases: Array<{ Text?: string }> }).KeyPhrases[0]?.Text).toBe("invoice");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Comprehend_20171127.DetectKeyPhrases`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ComprehendClient({ fetch });

    await expect(callTool("DetectSentiment", {}, client)).rejects.toThrow(/Invalid input/);
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
