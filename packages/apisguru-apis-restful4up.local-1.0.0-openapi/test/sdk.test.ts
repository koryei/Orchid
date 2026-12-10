import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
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

function formOf(body: unknown): FormData {
  if (!(body instanceof FormData)) {
    throw new Error("expected a multipart/form-data body");
  }
  return body;
}

const SAMPLE_BYTES = new Uint8Array([77, 90, 144, 0]);

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /apply-yara-rules",
      "HEAD /clean",
      "POST /emulation-output",
      "POST /generate-partial-yara-rules",
      "POST /unpack",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("applyYaraRules sends a multipart body with file, rules and unpacking flag", async () => {
    const payload = { yara_command: "yara -r rules.yar sample.exe", is_success: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.applyYaraRules({
      file: SAMPLE_BYTES,
      filename: "sample.exe",
      rules: ["cnV", "s2U"],
      isUnpackingRequired: true,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://restful4up.local/apply-yara-rules");
    expect(calls[0]?.headers.get("Accept")).toBe("*/*");
    const form = formOf(calls[0]?.body);
    expect(form.getAll("rules")).toEqual(["cnV", "s2U"]);
    expect(form.get("is_unpacking_required")).toBe("true");
    expect(form.get("file")).toBeInstanceOf(Blob);
  });

  test("applyYaraRules rejects rule counts outside the OpenAPI bounds", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new OrchidClient({ fetch });
    await expect(client.applyYaraRules({ file: SAMPLE_BYTES, rules: [] })).rejects.toThrow(
      "rules must contain between 1 and 10 entries"
    );
    expect(calls).toHaveLength(0);
  });

  test("clean issues a HEAD request and resolves without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.clean()).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe("http://restful4up.local/clean");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("emulationOutput posts the file and decodes the output array", async () => {
    const { fetch, calls } = mockFetch(() => json({ output: ["push eax", "ret"] }));
    const client = new OrchidClient({ fetch, baseUrl: "http://localhost:8080/" });
    const result = await client.emulationOutput({ file: SAMPLE_BYTES });
    expect(result.output).toEqual(["push eax", "ret"]);
    expect(calls[0]?.url).toBe("http://localhost:8080/emulation-output");
    expect(formOf(calls[0]?.body).get("file")).toBeInstanceOf(Blob);
  });

  test("generatePartialYaraRule forwards every optional form field", async () => {
    const rule = {
      name: "partial_rule",
      meta: { date: "2024-01-01", md5sum: "a", sha256sum: "b", sha512sum: "c" },
      strings: [["$a", "text"]],
    };
    const { fetch, calls } = mockFetch(() => json({ rule }));
    const client = new OrchidClient({ fetch });
    const result = await client.generatePartialYaraRule({
      file: SAMPLE_BYTES,
      isUnpackingRequired: "false",
      minimumStringLength: 4,
      stringsToIgnore: ["kernel32", "ntdll"],
    });
    expect(result.rule?.name).toBe("partial_rule");
    const form = formOf(calls[0]?.body);
    expect(form.get("is_unpacking_required")).toBe("false");
    expect(form.get("minimum_string_length")).toBe("4");
    expect(form.getAll("strings_to_ignore")).toEqual(["kernel32", "ntdll"]);
  });

  test("unpack returns the raw binary payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 }));
    const client = new OrchidClient({ fetch });
    const bytes = await client.unpack({ file: SAMPLE_BYTES });
    expect(new Uint8Array(bytes)).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(calls[0]?.url).toBe("http://restful4up.local/unpack");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ status: 429, message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ output: ["ok"] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.emulationOutput({ file: SAMPLE_BYTES })).resolves.toEqual({ output: ["ok"] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the parsed error body and does not retry 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.applyYaraRules({ file: SAMPLE_BYTES, rules: ["cnV"] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ status: 400, message: "bad request" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.emulationOutput({ file: SAMPLE_BYTES })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.clean({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/clean")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ output: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.emulationOutput({ file: SAMPLE_BYTES })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("emulation_output handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ output: ["nop"] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "emulation_output");
    if (!tool) {
      throw new Error("emulation_output tool missing");
    }
    const result = await tool.handler({ file: "TVo=" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"output\":[\"nop\"]}");
    expect(calls[0]?.url).toBe("http://restful4up.local/emulation-output");
  });

  test("unpack_file handler returns base64 data of the unpacked binary", async () => {
    const { fetch } = mockFetch(() => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("unpack_file", { file: "TVo=" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":\"AQID\"}");
  });

  test("clean_uploads handler calls HEAD /clean", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("clean_uploads", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"cleaned\":true}");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("apply_yara_rules validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: 500, message: "server error" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("apply_yara_rules", { file: "TVo=", rules: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("apply_yara_rules", { file: "TVo=", rules: ["cnV"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
