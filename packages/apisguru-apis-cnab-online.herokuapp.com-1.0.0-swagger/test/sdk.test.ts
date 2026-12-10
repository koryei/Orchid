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
  body: RequestInit["body"];
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

const FILE_PAYLOAD = {
  data: {
    id: "abc123",
    type: "files",
    attributes: {
      account_number: "12345-6",
      bank_code: 341,
      bank_name: "Itau",
      company_name: "ACME LTDA",
      generation_date: "2020-01-31",
      name: "retorno.txt",
    },
  },
};

const LINE_PAYLOAD = {
  data: [
    {
      id: "0",
      type: "lines",
      attributes: {
        raw_text: "3410001300001...",
        identified_fields: [{ name: "bank_code", start: 0, end: 3, value: "341" }],
      },
    },
  ],
};

const OCCURRENCE_PAYLOAD = {
  data: [
    {
      id: 1,
      type: "occurrences",
      attributes: {
        agency: "1234",
        bank_tax: 1.5,
        code: "06",
        code_name: "Liquidacao",
        is_payment: true,
        received_value: 100.25,
        sequencial_number: 1,
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /file",
      "GET /file/{fileId}",
      "GET /file/{fileId}/lines",
      "GET /file/{fileId}/occurrences",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("uploadFile posts multipart form data to /file", async () => {
    const { fetch, calls } = mockFetch(() => json(FILE_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.uploadFile({
      file: "0330000001RETORNO",
      filename: "retorno.txt",
      contentType: "text/plain",
    });
    expect(result.data?.id).toBe("abc123");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://cnab-online.herokuapp.com/v1/file");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    const uploaded = form.get("file") as File;
    expect(uploaded.name).toBe("retorno.txt");
    expect(await uploaded.text()).toBe("0330000001RETORNO");
  });

  test("getFile interpolates and encodes the fileId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(FILE_PAYLOAD));
    const client = createClient({ fetch, baseUrl: "https://example.test/v1/" });
    const result = await client.getFile("abc 123/../x");
    expect(result.data?.attributes?.bank_name).toBe("Itau");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/file/abc%20123%2F..%2Fx");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getFileLines returns the raw lines envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(LINE_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.getFileLines("abc123");
    expect(result.data?.[0]?.attributes?.identified_fields?.[0]?.value).toBe("341");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/file/abc123/lines");
  });

  test("getFileOccurrences returns settlement occurrences", async () => {
    const { fetch, calls } = mockFetch(() => json(OCCURRENCE_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.getFileOccurrences("abc123");
    expect(result.data?.[0]?.attributes?.is_payment).toBe(true);
    expect(result.data?.[0]?.attributes?.received_value).toBe(100.25);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/file/abc123/occurrences");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ title: "rate limited" }] }, 429, { "Retry-After": "0" }) : json(FILE_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFile("abc123")).resolves.toEqual(FILE_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ detail: "down" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFileLines("abc123").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ detail: "down" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ title: "not found" }] }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getFile("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/v1" });
    expect(() => client.buildUrl("/file/{fileId}")).toThrow('Missing path parameter "fileId"');
    expect(() => client.buildUrl("/file/{fileId}", { fileId: "" })).toThrow(
      'Invalid path parameter "fileId"'
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/file")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getFileOccurrences("abc123", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /file",
      "GET /file/{fileId}",
      "GET /file/{fileId}/lines",
      "GET /file/{fileId}/occurrences",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("upload_file handler executes the SDK upload", async () => {
    const { fetch, calls } = mockFetch(() => json(FILE_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "upload_file");
    if (!tool) {
      throw new Error("upload_file tool missing");
    }
    const result = await tool.handler({ content: "RETORNO", filename: "retorno.txt" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILE_PAYLOAD));
    expect(calls).toHaveLength(1);
  });

  test("get_file handler returns lines and occurrences through the server", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/occurrences")
        ? json(OCCURRENCE_PAYLOAD)
        : url.pathname.endsWith("/lines")
          ? json(LINE_PAYLOAD)
          : json(FILE_PAYLOAD)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(4);
    const file = await server.callTool("get_file", { fileId: "abc123" });
    expect(file.isError).toBeUndefined();
    const lines = await server.callTool("get_file_lines", { fileId: "abc123" });
    expect(lines.content[0]?.text).toBe(JSON.stringify(LINE_PAYLOAD));
    const occurrences = await server.callTool("get_file_occurrences", { fileId: "abc123" });
    expect(occurrences.content[0]?.text).toBe(JSON.stringify(OCCURRENCE_PAYLOAD));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ title: "boom" }] }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_file", { fileId: "../etc/passwd" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_file", { fileId: "abc123" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
