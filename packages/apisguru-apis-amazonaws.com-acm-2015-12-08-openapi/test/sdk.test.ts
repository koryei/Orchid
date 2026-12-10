import { describe, expect, test } from "bun:test";
import {
  AcmApiError,
  AcmClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://acm.us-east-1.amazonaws.com";
const ARN = "arn:aws:acm:us-east-1:123456789012:certificate/12345678-1234-1234-1234-123456789012";

describe("AcmClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=CertificateManager.ListCertificates")).toBe(
      `${BASE}/#X-Amz-Target=CertificateManager.ListCertificates`
    );
    expect(new AcmClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://acm.eu-west-1.amazonaws.com/"
    );
  });

  test("requestCertificate POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ CertificateArn: ARN }));
    const client = new AcmClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.requestCertificate({
      DomainName: "www.example.com",
      SubjectAlternativeNames: ["example.com"],
    });

    expect(res.CertificateArn).toBe(ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=CertificateManager.RequestCertificate`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("CertificateManager.RequestCertificate");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DomainName).toBe("www.example.com");
    expect(sent.SubjectAlternativeNames).toEqual(["example.com"]);
  });

  test("listCertificates keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ NextToken: "tok-2", CertificateSummaryList: [] }));
    const client = new AcmClient({ fetch });

    const res = await client.listCertificates({ MaxItems: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxItems=5&NextToken=tok-1#X-Amz-Target=CertificateManager.ListCertificates`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("CertificateManager.ListCertificates");
  });

  test("getAccountConfiguration sends an operation selector with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ExpiryEvents: { DaysBeforeExpiry: 45 } }));
    const client = new AcmClient({ fetch });

    const res = await client.getAccountConfiguration();

    expect(res.ExpiryEvents?.DaysBeforeExpiry).toBe(45);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=CertificateManager.GetAccountConfiguration`);
    expect(call.body).toBeUndefined();
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: [{ Key: "team", Value: "platform" }] });
    });
    const client = new AcmClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForCertificate({ CertificateArn: ARN });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws AcmApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidArnException", message: "bad arn" }, 400)
    );
    const client = new AcmClient({ fetch });

    let caught: unknown;
    try {
      await client.describeCertificate({ CertificateArn: ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AcmApiError);
    const apiError = caught as AcmApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidArnException");
    expect((apiError.body as JsonObject).message).toBe("bad arn");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new AcmClient({ fetch, maxRetries: 1 });

    await expect(client.renewCertificate({ CertificateArn: ARN })).rejects.toBeInstanceOf(
      AcmApiError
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
    const client = new AcmClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.addTagsToCertificate({ CertificateArn: ARN, Tags: [{ Key: "k", Value: "v" }] })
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
    const client = new AcmClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteCertificate({ CertificateArn: ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=CertificateManager.GetCertificate")).toBe(
      `${BASE}/#X-Amz-Target=CertificateManager.GetCertificate`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=CertificateManager.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 15 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(OPERATION_IDS).toHaveLength(15);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(15);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=CertificateManager.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    const requestCertificate = findTool("RequestCertificate");
    expect(requestCertificate).toBeDefined();
    expect(requestCertificate?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      requestCertificate?.inputSchema.safeParse({ DomainName: "www.example.com" }).success
    ).toBe(true);
    expect(findTool("DeleteCertificate")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteCertificate")?.inputSchema.safeParse({ CertificateArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("ListCertificates")?.inputSchema.safeParse({ MaxItems: 5000 }).success).toBe(false);
    expect(findTool("ExportCertificate")?.inputSchema.safeParse({ CertificateArn: ARN }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CertificateSummaryList: [{ CertificateArn: ARN }] })
    );
    const client = new AcmClient({ fetch });

    const res = await callTool(
      "ListCertificates",
      { MaxItems: 2, Includes: { keyTypes: ["RSA_2048"] } },
      client
    );

    const summaries =
      (res as { CertificateSummaryList?: Array<{ CertificateArn?: string }> })
        .CertificateSummaryList ?? [];
    expect(summaries[0]?.CertificateArn).toBe(ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxItems=2#X-Amz-Target=CertificateManager.ListCertificates`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("CertificateManager.ListCertificates");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Includes).toEqual({
      keyTypes: ["RSA_2048"],
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AcmClient({ fetch });

    await expect(callTool("GetCertificate", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
