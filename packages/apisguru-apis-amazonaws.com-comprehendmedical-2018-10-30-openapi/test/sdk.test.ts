import { describe, expect, test } from "bun:test";
import {
  ComprehendMedicalApiError,
  ComprehendMedicalClient,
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

const BASE = "https://comprehendmedical.us-east-1.amazonaws.com";

describe("URL helpers", () => {
  test("splitTemplate separates a documented fragment into query keys", () => {
    expect(splitTemplate("/finding/{id}#analyzerArn&resourceArn")).toEqual({
      path: "/finding/{id}",
      fragmentKeys: ["analyzerArn", "resourceArn"],
    });
    expect(splitTemplate("/analyzer")).toEqual({ path: "/analyzer", fragmentKeys: [] });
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
    expect(appendQuery("/jobs", { NextToken: undefined, MaxResults: undefined })).toBe("/jobs");
    expect(appendQuery("/jobs", { MaxResults: 5 })).toBe("/jobs?MaxResults=5");
    expect(appendQuery("/tags", { keys: ["a", "b"] })).toBe("/tags?keys=a&keys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("ComprehendMedicalClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new ComprehendMedicalClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://comprehendmedical.eu-west-1.amazonaws.com/"
    );
  });

  test("detectEntitiesV2 POSTs clinical text to the documented target path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Entities: [{ Id: 1, Text: "headache", Category: "MEDICAL_CONDITION" }], ModelVersion: "2.0.0" })
    );
    const client = new ComprehendMedicalClient({ fetch });

    const res = await client.detectEntitiesV2({ Text: "patient has headache" });

    expect(res.ModelVersion).toBe("2.0.0");
    expect(res.Entities[0]?.Text).toBe("headache");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=ComprehendMedical_20181030.DetectEntitiesV2`);
    expect(call.headers.get("X-Amz-Target")).toBe("ComprehendMedical_20181030.DetectEntitiesV2");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Text).toBe("patient has headache");
  });

  test("detectPHI returns entities and a pagination token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Entities: [{ Id: 0, Category: "PROTECTED_HEALTH_INFORMATION" }],
        ModelVersion: "1.0.0",
        PaginationToken: "t2",
      })
    );
    const client = new ComprehendMedicalClient({ fetch });

    const res = await client.detectPHI({ Text: "John Doe was seen" });

    expect(res.PaginationToken).toBe("t2");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("ComprehendMedical_20181030.DetectPHI");
  });

  test("inferICD10CM links conditions to concepts", async () => {
    const { fetch } = mockFetch(() =>
      json({ Entities: [{ Text: "flu", Category: "MEDICAL_CONDITION", ICD10CMConcepts: [{ Code: "J11" }] }] })
    );
    const client = new ComprehendMedicalClient({ fetch });

    const res = await client.inferICD10CM({ Text: "patient has flu" });

    expect(res.Entities[0]?.ICD10CMConcepts?.[0]?.Code).toBe("J11");
  });

  test("inferSNOMEDCT returns ontology details and character counts", async () => {
    const { fetch } = mockFetch(() =>
      json({
        Entities: [],
        SNOMEDCTDetails: { Edition: "US", Language: "en", VersionDate: "2023-03" },
        Characters: { OriginalTextCharacters: 12 },
      })
    );
    const client = new ComprehendMedicalClient({ fetch });

    const res = await client.inferSNOMEDCT({ Text: "chest pain x" });

    expect(res.SNOMEDCTDetails?.Edition).toBe("US");
    expect(res.Characters?.OriginalTextCharacters).toBe(12);
  });

  test("describePHIDetectionJob sends the job id in the body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ComprehendMedicalAsyncJobProperties: { JobId: "j-1", JobStatus: "COMPLETED" } })
    );
    const client = new ComprehendMedicalClient({ fetch });

    const res = await client.describePHIDetectionJob({ JobId: "j-1" });

    expect(res.ComprehendMedicalAsyncJobProperties?.JobStatus).toBe("COMPLETED");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.JobId).toBe("j-1");
  });

  test("startICD10CMInferenceJob forwards the full job configuration", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "j-9" }));
    const client = new ComprehendMedicalClient({ fetch });

    const res = await client.startICD10CMInferenceJob({
      InputDataConfig: { S3Bucket: "in-bucket", S3Key: "docs/" },
      OutputDataConfig: { S3Bucket: "out-bucket" },
      DataAccessRoleArn: "arn:aws:iam::123456789012:role/cm",
      LanguageCode: "en",
      JobName: "nightly",
    });

    expect(res.JobId).toBe("j-9");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.LanguageCode).toBe("en");
    expect(sent.InputDataConfig).toEqual({ S3Bucket: "in-bucket", S3Key: "docs/" });
    expect((sent.OutputDataConfig as JsonObject).S3Bucket).toBe("out-bucket");
  });

  test("listRxNormInferenceJobs forwards the filter and pagination", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ComprehendMedicalAsyncJobPropertiesList: [{ JobId: "j-1" }], NextToken: "t2" })
    );
    const client = new ComprehendMedicalClient({ fetch });

    const res = await client.listRxNormInferenceJobs({
      Filter: { JobStatus: "COMPLETED" },
      MaxResults: 10,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.MaxResults).toBe(10);
    expect((sent.Filter as JsonObject).JobStatus).toBe("COMPLETED");
  });

  test("stopEntitiesDetectionV2Job returns the stopped job id", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "j-1" }));
    const client = new ComprehendMedicalClient({ fetch });

    const res = await client.stopEntitiesDetectionV2Job({ JobId: "j-1" });

    expect(res.JobId).toBe("j-1");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "ComprehendMedical_20181030.StopEntitiesDetectionV2Job"
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ComprehendMedicalAsyncJobPropertiesList: [] });
    });
    const client = new ComprehendMedicalClient({ fetch, maxRetries: 2 });

    const res = await client.listEntitiesDetectionV2Jobs();

    expect(res.ComprehendMedicalAsyncJobPropertiesList).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ComprehendMedicalApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad text" }, 400)
    );
    const client = new ComprehendMedicalClient({ fetch });

    let caught: unknown;
    try {
      await client.detectEntities({ Text: "x" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ComprehendMedicalApiError);
    const apiError = caught as ComprehendMedicalApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad text");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ComprehendMedicalClient({ fetch, maxRetries: 1 });

    await expect(client.detectPHI({ Text: "x" })).rejects.toBeInstanceOf(ComprehendMedicalApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ComprehendMedicalClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.detectEntitiesV2({ Text: "x" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ComprehendMedicalClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.detectEntities({ Text: "x" })).rejects.toThrow();
  });

  test("signs requests with SigV4 when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ Entities: [], ModelVersion: "1.0.0" }));
    const client = new ComprehendMedicalClient({
      fetch,
      region: "us-east-1",
      credentials: { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret", sessionToken: "sess" },
    });

    await client.detectEntities({ Text: "x" });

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
      target: "ComprehendMedical_20181030.DetectPHI",
      body: '{"Text":"x"}',
      credentials: { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret" },
      now: new Date("2020-01-01T00:00:00Z"),
    };
    const headers = await signRequest(options);
    const again = await signRequest(options);
    expect(headers.Authorization).toBe(again.Authorization);
    expect(headers["X-Amz-Date"]).toBe("20200101T000000Z");
    expect(headers["X-Amz-Credential"]).toContain("20200101/us-east-1/comprehendmedical/aws4_request");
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
  test("declares 26 unique POST operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(26);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=ComprehendMedical_20181030.")).toBe(true);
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
    expect(findTool("DetectPHI")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DetectPHI")?.inputSchema.safeParse({ Text: "x" }).success).toBe(true);
    expect(findTool("DetectPHI")?.inputSchema.safeParse({ Text: "" }).success).toBe(false);
    expect(findTool("DetectPHI")?.inputSchema.safeParse({ Text: "x".repeat(20001) }).success).toBe(false);
    expect(findTool("InferICD10CM")?.inputSchema.safeParse({ Text: "x".repeat(10001) }).success).toBe(false);
    expect(findTool("DescribePHIDetectionJob")?.inputSchema.safeParse({ JobId: "" }).success).toBe(false);
    expect(
      findTool("StartPHIDetectionJob")?.inputSchema.safeParse({
        InputDataConfig: { S3Bucket: "in-bucket" },
        OutputDataConfig: { S3Bucket: "out-bucket" },
        DataAccessRoleArn: "arn:aws:iam::123456789012:role/cm",
        LanguageCode: "en",
      }).success
    ).toBe(true);
    expect(
      findTool("StartPHIDetectionJob")?.inputSchema.safeParse({
        InputDataConfig: { S3Bucket: "in-bucket" },
        OutputDataConfig: { S3Bucket: "out-bucket" },
        DataAccessRoleArn: "not-an-arn",
        LanguageCode: "fr",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Entities: [{ Id: 0, Text: "aspirin", Category: "MEDICATION" }], ModelVersion: "1.0.0" })
    );
    const client = new ComprehendMedicalClient({ fetch });

    const res = await callTool("InferRxNorm", { Text: "aspirin 81mg" }, client);

    expect((res as { Entities: Array<{ Text?: string }> }).Entities[0]?.Text).toBe("aspirin");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=ComprehendMedical_20181030.InferRxNorm`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ComprehendMedicalClient({ fetch });

    await expect(callTool("DetectEntitiesV2", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
