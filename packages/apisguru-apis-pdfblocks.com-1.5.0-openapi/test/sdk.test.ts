import { describe, expect, test } from "bun:test";
import {
  PdfApiError,
  PdfBlocksClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  AddPasswordInput,
  MCP_TOOLS,
  RotatePagesInput,
  SingleFileInput,
  createRotatePagesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  form: FormData | null;
}

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const INPUT_FILE = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);

function pdfResponse(status = 200, headers: Record<string, string> = {}): Response {
  return new Response(PDF_BYTES, {
    status,
    headers: { "Content-Type": "application/pdf", ...headers },
  });
}

function jsonResponse(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/problem+json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = init?.body;
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      form: body instanceof FormData ? body : null,
    });
    return queue.shift() ?? jsonResponse({ title: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 12 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(12);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain("POST /v1/add_password");
    expect(keys).toContain("POST /v1/add_watermark/image");
    expect(keys).toContain("POST /v1/rotate_pages");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(12);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("rotate_pages")?.path).toBe("/v1/rotate_pages");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("PdfBlocksClient", () => {
  test("addPassword posts multipart form data with the api key header", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.addPassword({
      file: INPUT_FILE,
      password: "pa$$word",
      encryptionAlgorithm: "AES-256",
    });

    expect(result.contentType).toBe("application/pdf");
    expect(Array.from(result.bytes)).toEqual(Array.from(PDF_BYTES));

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://api.pdfblocks.com/v1/add_password");
    expect(call?.headers.get("X-Api-Key")).toBe("secret-key");
    expect(call?.form?.get("password")).toBe("pa$$word");
    expect(call?.form?.get("encryption_algorithm")).toBe("AES-256");
    expect(call?.form?.get("file")).toBeInstanceOf(Blob);
  });

  test("mergeDocuments appends every file part in order", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new PdfBlocksClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.mergeDocuments({
      file: [INPUT_FILE, new Blob(["second"], { type: "application/pdf" })],
    });

    const call = mock.calls[0];
    expect(call?.url).toBe("https://example.test/v1/merge_documents");
    expect(call?.form?.getAll("file").length).toBe(2);
  });

  test("rotatePages forwards the angle and page range", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.rotatePages({ file: INPUT_FILE, angle: -90, firstPage: 2, lastPage: 5 });

    const form = mock.calls[0]?.form;
    expect(form?.get("angle")).toBe("-90");
    expect(form?.get("first_page")).toBe("2");
    expect(form?.get("last_page")).toBe("5");
  });

  test("addRestrictions sends boolean restriction flags as strings", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.addRestrictions({
      file: INPUT_FILE,
      ownerPassword: "owner",
      allowPrint: false,
      allowCopyContent: true,
    });

    const form = mock.calls[0]?.form;
    expect(form?.get("owner_password")).toBe("owner");
    expect(form?.get("allow_print")).toBe("false");
    expect(form?.get("allow_copy_content")).toBe("true");
    expect(form?.get("allow_fill_form")).toBeNull();
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([pdfResponse(429, { "Retry-After": "0" }), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.reversePages({ file: INPUT_FILE });

    expect(result.bytes.length).toBe(PDF_BYTES.length);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([pdfResponse(503), pdfResponse(503), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.removeSignatures({ file: INPUT_FILE });

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("throws PdfApiError with the problem+json body on 400 without retrying", async () => {
    const problem = {
      status: 400,
      title: "One or more validation errors occurred.",
      errors: { file: ["Could not parse the PDF document."] },
    };
    const mock = makeFetch([jsonResponse(problem, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    let caught: unknown;
    try {
      await client.extractPages({ file: INPUT_FILE });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(PdfApiError);
    expect((caught as PdfApiError).status).toBe(400);
    expect(mock.calls.length).toBe(1);
  });

  test("gives up after maxRetries 500 responses", async () => {
    const mock = makeFetch([pdfResponse(500), pdfResponse(500)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    await expect(client.removePages({ file: INPUT_FILE })).rejects.toBeInstanceOf(PdfApiError);
    expect(mock.calls.length).toBe(2);
  });

  test("rejects a header value containing CRLF before any request is issued", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.addPassword({ file: INPUT_FILE, password: "pass" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("rotate_pages handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createRotatePagesTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ file: INPUT_FILE, angle: 180 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.form?.get("angle")).toBe("180");
  });

  test("rotate_pages schema rejects an unsupported angle", () => {
    expect(RotatePagesInput.safeParse({ file: INPUT_FILE, angle: 45 }).success).toBe(false);
  });

  test("add_password schema enforces the password pattern and rejects unknown keys", () => {
    expect(AddPasswordInput.safeParse({ file: INPUT_FILE, password: "ab" }).success).toBe(false);
    expect(AddPasswordInput.safeParse({ file: INPUT_FILE, password: "pass" }).success).toBe(true);
    expect(
      AddPasswordInput.safeParse({ file: INPUT_FILE, password: "pass", unexpected: 1 }).success
    ).toBe(false);
  });

  test("single file schema requires a non-empty file", () => {
    expect(SingleFileInput.safeParse({ file: "" }).success).toBe(false);
    expect(SingleFileInput.safeParse({}).success).toBe(false);
    expect(SingleFileInput.safeParse({ file: INPUT_FILE }).success).toBe(true);
  });
});
