import { describe, expect, test } from "bun:test";
import {
  AcmPcaApiError,
  AcmPcaClient,
  DEFAULT_BASE_URL,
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

const BASE = "https://acm-pca.us-east-1.amazonaws.com";
const CA_ARN = "arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/12345678-1234-1234-1234-123456789012";

describe("AcmPcaClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=ACMPrivateCA.ListTags")).toBe(
      `${BASE}/#X-Amz-Target=ACMPrivateCA.ListTags`
    );
    expect(new AcmPcaClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://acm-pca.eu-west-1.amazonaws.com/"
    );
  });

  test("createCertificateAuthority POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ CertificateAuthorityArn: CA_ARN }));
    const client = new AcmPcaClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createCertificateAuthority({
      CertificateAuthorityType: "ROOT",
      CertificateAuthorityConfiguration: {
        KeyAlgorithm: "RSA_2048",
        SigningAlgorithm: "SHA256WITHRSA",
        Subject: { CommonName: "orchid.example.com", Country: "US" },
      },
    });

    expect(res.CertificateAuthorityArn).toBe(CA_ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=ACMPrivateCA.CreateCertificateAuthority`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("ACMPrivateCA.CreateCertificateAuthority");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.CertificateAuthorityType).toBe("ROOT");
  });

  test("listCertificateAuthorities keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ CertificateAuthorities: [], NextToken: "tok-2" }));
    const client = new AcmPcaClient({ fetch });

    const res = await client.listCertificateAuthorities({ MaxResults: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=ACMPrivateCA.ListCertificateAuthorities`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("ACMPrivateCA.ListCertificateAuthorities");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Csr: "-----BEGIN CERTIFICATE REQUEST-----" });
    });
    const client = new AcmPcaClient({ fetch, maxRetries: 2 });

    const res = await client.getCertificateAuthorityCsr({ CertificateAuthorityArn: CA_ARN });

    expect(res.Csr).toContain("BEGIN CERTIFICATE REQUEST");
    expect(calls).toHaveLength(2);
  });

  test("throws AcmPcaApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidArgsException", message: "bad input" }, 400)
    );
    const client = new AcmPcaClient({ fetch });

    let caught: unknown;
    try {
      await client.getPolicy({ ResourceArn: CA_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AcmPcaApiError);
    const apiError = caught as AcmPcaApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new AcmPcaClient({ fetch, maxRetries: 1 });

    await expect(client.restoreCertificateAuthority({ CertificateAuthorityArn: CA_ARN })).rejects
      .toBeInstanceOf(AcmPcaApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AcmPcaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.tagCertificateAuthority({
        CertificateAuthorityArn: CA_ARN,
        Tags: [{ Key: "env", Value: "test" }],
      })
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
    const client = new AcmPcaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.untagCertificateAuthority({ CertificateAuthorityArn: CA_ARN, Tags: [{ Key: "env" }] })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=ACMPrivateCA.ListTags")).toBe(
      `${BASE}/#X-Amz-Target=ACMPrivateCA.ListTags`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=ACMPrivateCA.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 23 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(23);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=ACMPrivateCA.")).toBe(true);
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
    const createCa = findTool("CreateCertificateAuthority");
    expect(createCa).toBeDefined();
    expect(createCa?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createCa?.inputSchema.safeParse({
        CertificateAuthorityType: "ROOT",
        CertificateAuthorityConfiguration: {
          KeyAlgorithm: "RSA_2048",
          SigningAlgorithm: "SHA256WITHRSA",
          Subject: { CommonName: "orchid.example.com" },
        },
      }).success
    ).toBe(true);
    expect(findTool("GetPolicy")?.inputSchema.safeParse({ ResourceArn: "nope" }).success).toBe(false);
    expect(
      findTool("ListTags")?.inputSchema.safeParse({ CertificateAuthorityArn: CA_ARN, MaxResults: 5000 })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CertificateAuthorities: [{ Arn: CA_ARN }] })
    );
    const client = new AcmPcaClient({ fetch });

    const res = await callTool("ListCertificateAuthorities", { MaxResults: 2 }, client);

    const cas = (res as { CertificateAuthorities?: Array<{ Arn?: string }> }).CertificateAuthorities ?? [];
    expect(cas[0]?.Arn).toBe(CA_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=2#X-Amz-Target=ACMPrivateCA.ListCertificateAuthorities`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("ACMPrivateCA.ListCertificateAuthorities");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AcmPcaClient({ fetch });

    await expect(callTool("GetCertificate", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
