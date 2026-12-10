import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  SDK_ENDPOINTS,
  TARGET_HEADER,
  TARGET_PREFIX,
  TranslateApiError,
  TranslateClient,
  appendQuery,
  createClient,
  endpointFor,
  expandPath,
  regionEndpoint,
  resolveSameOrigin,
  targetFromPath,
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

const BASE = "https://translate.us-east-1.amazonaws.com";

describe("TranslateClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://translate.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new TranslateClient({ region: "ap-south-1" }).buildUrl("/")).toBe(
      "https://translate.ap-south-1.amazonaws.com/"
    );
  });

  test("translateText POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        TranslatedText: "Hola",
        SourceLanguageCode: "en",
        TargetLanguageCode: "es",
      })
    );
    const client = new TranslateClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 t" } });

    const res = await client.translateText({
      Text: "Hello",
      SourceLanguageCode: "en",
      TargetLanguageCode: "es",
    });

    expect(res.TranslatedText).toBe("Hola");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}TranslateText`);
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 t");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Text: "Hello",
      SourceLanguageCode: "en",
      TargetLanguageCode: "es",
    });
  });

  test("listLanguages forwards pagination both as query and as body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Languages: [{ LanguageName: "Spanish", LanguageCode: "es" }], NextToken: "n-2" })
    );
    const client = new TranslateClient({ fetch });

    const res = await client.listLanguages({ MaxResults: 5, NextToken: "n-1" });

    expect(res.Languages?.[0]?.LanguageCode).toBe("es");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=5&NextToken=n-1`);
    expect(call.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}ListLanguages`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ MaxResults: 5, NextToken: "n-1" });
  });

  test("translateDocument sends the document payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        TranslatedDocument: { Content: "SGVsbG8=" },
        SourceLanguageCode: "en",
        TargetLanguageCode: "de",
      })
    );
    const client = new TranslateClient({ fetch });

    const res = await client.translateDocument({
      Document: { Content: "SGVsbG8=", ContentType: "text/plain" },
      SourceLanguageCode: "en",
      TargetLanguageCode: "de",
    });

    expect(res.TranslatedDocument.Content).toBe("SGVsbG8=");
    const call = callAt(calls, 0);
    expect(call.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}TranslateDocument`);
    expect(JSON.parse(call.body ?? "{}").Document).toEqual({
      Content: "SGVsbG8=",
      ContentType: "text/plain",
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ JobId: "j-1", JobStatus: "STOPPED" });
    });
    const client = new TranslateClient({ fetch, maxRetries: 2 });

    const res = await client.stopTextTranslationJob({ JobId: "j-1" });

    expect(res.JobStatus).toBe("STOPPED");
    expect(calls).toHaveLength(2);
  });

  test("throws TranslateApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "terminology missing" }, 480)
    );
    const client = new TranslateClient({ fetch });

    let caught: unknown;
    try {
      await client.getTerminology({ Name: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TranslateApiError);
    const apiError = caught as TranslateApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("terminology missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new TranslateClient({ fetch, maxRetries: 1 });

    await expect(client.listParallelData()).rejects.toBeInstanceOf(TranslateApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TranslateClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.translateText({ Text: "hi", SourceLanguageCode: "en", TargetLanguageCode: "es" })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TranslateClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listTerminologies()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });
});

describe("path, query and target helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/v1/{Name}", { Name: "abc" })).toBe("/v1/abc");
    expect(() => expandPath("/v1/{Name}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/v1/{Name}", { Name: ".." })).toThrow(/Invalid path parameter/);
    expect(() => expandPath("/v1/{Name}", { Name: "a/b" })).toThrow(/Invalid path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/", { MaxResults: undefined })).toBe("/");
    expect(appendQuery("/", { MaxResults: 5 })).toBe("/?MaxResults=5");
    expect(appendQuery("/p?x=0#f", { NextToken: "n" })).toBe("/p?x=0&NextToken=n#f");
  });

  test("targetFromPath reads the X-Amz-Target fragment", () => {
    expect(targetFromPath("/#X-Amz-Target=AWSShineFrontendService_20170701.TranslateText")).toBe(
      "AWSShineFrontendService_20170701.TranslateText"
    );
    expect(targetFromPath("/")).toBe("");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation with its real method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSShineFrontendService_20170701.")).toBe(
        true
      );
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
    }
    expect(keys.has("POST /#X-Amz-Target=AWSShineFrontendService_20170701.TranslateText")).toBe(
      true
    );
    expect(keys.has("POST /#X-Amz-Target=AWSShineFrontendService_20170701.ImportTerminology")).toBe(
      true
    );
  });

  test("endpointFor resolves operations and rejects unknown ones", () => {
    expect(endpointFor("TranslateText")).toEqual({
      method: "POST",
      path: "/#X-Amz-Target=AWSShineFrontendService_20170701.TranslateText",
      operationId: "TranslateText",
    });
    expect(() => endpointFor("Missing" as "TranslateText")).toThrow(/Unknown operation/);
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
    expect(findTool("TranslateText")?.inputSchema.safeParse({ text: "hi" }).success).toBe(false);
    expect(
      findTool("TranslateText")?.inputSchema.safeParse({
        text: "hi",
        sourceLanguageCode: "en",
        targetLanguageCode: "es",
      }).success
    ).toBe(true);
    expect(
      findTool("TranslateText")?.inputSchema.safeParse({
        text: "hi",
        sourceLanguageCode: "en",
        targetLanguageCode: "es",
        unexpected: 1,
      }).success
    ).toBe(false);
    expect(findTool("DeleteTerminology")?.inputSchema.safeParse({ name: "bad name!" }).success).toBe(
      false
    );
    expect(findTool("ListLanguages")?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ TranslatedText: "Hola", SourceLanguageCode: "en", TargetLanguageCode: "es" })
    );
    const client = new TranslateClient({ fetch });

    const res = await callTool(
      "TranslateText",
      { text: "Hello", sourceLanguageCode: "en", targetLanguageCode: "es" },
      client
    );

    expect((res as { TranslatedText?: string }).TranslatedText).toBe("Hola");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}TranslateText`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Text: "Hello",
      SourceLanguageCode: "en",
      TargetLanguageCode: "es",
    });
  });

  test("handler maps camelCase input onto the SDK request shape", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "j-9", JobStatus: "IN_PROGRESS" }));
    const client = new TranslateClient({ fetch });

    const res = await callTool(
      "StartTextTranslationJob",
      {
        inputDataConfig: { s3Uri: "s3://bucket/in", contentType: "text/plain" },
        outputDataConfig: { s3Uri: "s3://bucket/out" },
        dataAccessRoleArn: "arn:aws:iam::123456789012:role/TranslateRole",
        sourceLanguageCode: "en",
        targetLanguageCodes: ["es", "de"],
        clientToken: "token-1",
        settings: { formality: "FORMAL" },
      },
      client
    );

    expect((res as { JobId?: string }).JobId).toBe("j-9");
    const call = callAt(calls, 0);
    expect(call.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}StartTextTranslationJob`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      InputDataConfig: { S3Uri: "s3://bucket/in", ContentType: "text/plain" },
      OutputDataConfig: { S3Uri: "s3://bucket/out" },
      DataAccessRoleArn: "arn:aws:iam::123456789012:role/TranslateRole",
      SourceLanguageCode: "en",
      TargetLanguageCodes: ["es", "de"],
      ClientToken: "token-1",
      Settings: { Formality: "FORMAL" },
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TranslateClient({ fetch });

    await expect(callTool("DeleteTerminology", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
