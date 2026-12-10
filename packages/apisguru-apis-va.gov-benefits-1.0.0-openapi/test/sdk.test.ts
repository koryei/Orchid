import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function bodyBytes(body: BodyInit | null | undefined): Uint8Array {
  if (body instanceof ArrayBuffer) {
    return new Uint8Array(body);
  }
  throw new Error("expected an ArrayBuffer body");
}

const GUID = "6d8433c1-cd55-4c24-affd-f592287a7572";
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);

const validMetadata = {
  veteranFirstName: "Jane",
  veteranLastName: "Doe-Smith",
  fileNumber: "012345678",
  zipCode: "97202",
  source: "MyVSO",
};

const statusRecord = {
  id: GUID,
  type: "document_upload",
  attributes: { guid: GUID, status: "received", updated_at: "2018-07-30T17:31:15.958Z" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "PUT /path",
      "POST /uploads",
      "POST /uploads/report",
      "POST /uploads/validate_document",
      "GET /uploads/{id}",
      "GET /uploads/{id}/download",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("postBenefitsDocumentUpload returns the data envelope and sends the apikey header", async () => {
    const payload = {
      data: {
        id: GUID,
        type: "document_upload",
        attributes: { guid: GUID, status: "pending", location: "https://sandbox-api.va.gov/up/1" },
      },
    };
    const { fetch, calls } = mockFetch(() => json(payload, 202));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const created = await client.postBenefitsDocumentUpload();
    expect(created.attributes.location).toBe("https://sandbox-api.va.gov/up/1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://sandbox-api.va.gov/services/vba_documents/v1/uploads");
    expect(calls[0]?.headers.get("apikey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("putBenefitsDocumentUpload builds a multipart body with metadata, content and attachments", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "md5-hash" } })
    );
    const client = new OrchidClient({ fetch });
    const receipt = await client.putBenefitsDocumentUpload({
      metadata: { ...validMetadata, businessLine: "CMP", docType: "21-22" },
      content: PDF_BYTES,
      attachments: [new Uint8Array([0x25, 0x50])],
      contentMd5: "abc123==",
      location: "https://sandbox-api.va.gov/services_user_content/vba_documents/xyz",
    });
    expect(receipt).toEqual({ status: 200, etag: "md5-hash" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://sandbox-api.va.gov/services_user_content/vba_documents/xyz");
    expect(calls[0]?.headers.get("Content-MD5")).toBe("abc123==");
    const contentType = calls[0]?.headers.get("Content-Type") ?? "";
    expect(contentType.startsWith("multipart/form-data; boundary=")).toBe(true);
    expect(calls[0]?.headers.get("apikey")).toBeNull();
    const bodyText = new TextDecoder().decode(bodyBytes(calls[0]?.body));
    expect(bodyText).toContain('name="metadata"');
    expect(bodyText).toContain('name="content"');
    expect(bodyText).toContain('name="attachment1"');
    expect(bodyText).toContain('"businessLine":"CMP"');
  });

  test("getBenefitsDocumentUploadStatusReport posts the GUID list", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [statusRecord] }));
    const client = createClient({ fetch });
    const report = await client.getBenefitsDocumentUploadStatusReport({ ids: [GUID] });
    expect(report).toHaveLength(1);
    expect(report[0]?.attributes.status).toBe("received");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/services/vba_documents/v1/uploads/report");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ ids: [GUID] });
  });

  test("postBenefitsDocumentUploadValidateDocument sends raw PDF bytes", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: { type: "documentValidation", attributes: { status: "valid" } } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.postBenefitsDocumentUploadValidateDocument(PDF_BYTES);
    expect(result.attributes?.status).toBe("valid");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/pdf");
    expect(bodyBytes(calls[0]?.body)).toEqual(PDF_BYTES);
  });

  test("getBenefitsDocumentUploadStatus handles path params and the sandbox Status-Override header", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: statusRecord }));
    const client = new OrchidClient({ fetch });
    const status = await client.getBenefitsDocumentUploadStatus(GUID, {
      statusOverride: "success",
    });
    expect(status.attributes.guid).toBe(GUID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/services/vba_documents/v1/uploads/${GUID}`);
    expect(calls[0]?.headers.get("Status-Override")).toBe("success");
    await expect(client.getBenefitsDocumentUploadStatus("../etc/passwd")).rejects.toThrow(
      "Invalid path parameter"
    );
  });

  test("getBenefitsDocumentUploadDownload returns raw zip bytes", async () => {
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    const { fetch, calls } = mockFetch(
      () => new Response(zip, { status: 200, headers: { "Content-Type": "application/zip" } })
    );
    const client = new OrchidClient({ fetch });
    const bytes = await client.getBenefitsDocumentUploadDownload(GUID);
    expect(bytes).toEqual(zip);
    expect(calls[0]?.headers.get("Accept")).toBe("application/zip");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ Message: "API rate limit exceeded" }, 429, { "Retry-After": "0" })
        : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBenefitsDocumentUploadStatusReport({ ids: [GUID] })).resolves.toEqual(
      []
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.postBenefitsDocumentUpload().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "Unauthorized Request" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.postBenefitsDocumentUpload()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.postBenefitsDocumentUpload()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.postBenefitsDocumentUpload({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/uploads")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({
      baseUrl: "https://sandbox-api.va.gov/services/vba_documents/v1",
    });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.postBenefitsDocumentUpload()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "PUT /path",
      "POST /uploads",
      "POST /uploads/report",
      "POST /uploads/validate_document",
      "GET /uploads/{id}",
      "GET /uploads/{id}/download",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_benefits_document_upload_status handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: statusRecord }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_benefits_document_upload_status");
    if (!tool) {
      throw new Error("get_benefits_document_upload_status tool missing");
    }
    const result = await tool.handler({ id: GUID, statusOverride: "vbms" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(statusRecord);
    expect(calls[0]?.headers.get("Status-Override")).toBe("vbms");
  });

  test("put_benefits_document_upload handler validates input and forwards the payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("put_benefits_document_upload", {
      metadata: { ...validMetadata, fileNumber: "abc" },
      content: "JVBERi0x",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("put_benefits_document_upload", {
      metadata: validMetadata,
      content: "JVBERi0x",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/services/vba_documents/v1/path");
    expect(new TextDecoder().decode(bodyBytes(calls[0]?.body))).toContain('"source":"MyVSO"');
  });

  test("post_benefits_document_upload_validate_document forwards decoded PDF bytes", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { attributes: { status: "valid" } } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("post_benefits_document_upload_validate_document", {
      document: btoa(String.fromCharCode(...PDF_BYTES)),
    });
    expect(result.isError).toBeUndefined();
    expect(bodyBytes(calls[0]?.body)).toEqual(PDF_BYTES);
  });

  test("get_benefits_document_upload_download returns base64 zip content", async () => {
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    const { fetch } = mockFetch(() => new Response(zip, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_benefits_document_upload_download", { id: GUID });
    expect(result.content[0]?.text).toBe(btoa("PK\u0003\u0004"));
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: 500, detail: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("post_benefits_document_upload", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
