import { describe, expect, test } from "bun:test";
import { ApiError, PowerToolsClient, aborted, formData, parseLoose, resolveUrl, sleep } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";
import { hangUntilAbort, jsonResponse, statefulFetch, textResponse } from "./mock";

describe("transport helpers", () => {
  test("resolveUrl rejects traversal, query injection and foreign schemes", () => {
    expect(() => resolveUrl("https://api.test/v1", "/../secret")).toThrow("Unsafe path");
    expect(() => resolveUrl("https://api.test/v1", "relative")).toThrow("Unsafe path");
    expect(() => resolveUrl("https://api.test/v1", "/a?b=1")).toThrow("Unsafe path");
    expect(() => resolveUrl("https://api.test/v1", "/a#frag")).toThrow("Unsafe path");
    expect(() => resolveUrl("https://api.test/v1", "/a\\b")).toThrow("Unsafe path");
    expect(() => resolveUrl("file:///etc/passwd", "/a")).toThrow("Unsupported protocol");
    expect(resolveUrl("https://api.test/v1/", "/Sum").toString()).toBe("https://api.test/v1/Sum");
    expect(resolveUrl("http://localhost:8080", "/Sum").toString()).toBe("http://localhost:8080/Sum");
  });

  test("parseLoose keeps non-JSON text and maps empty bodies to undefined", () => {
    expect(parseLoose("")).toBeUndefined();
    expect(parseLoose('{"a":1}')).toEqual({ a: 1 });
    expect(parseLoose("<html>oops</html>")).toBe("<html>oops</html>");
  });

  test("formData skips objects, undefined and nested values", () => {
    const file = new Blob(["hi"], { type: "text/plain" });
    const form = formData({ a: "text", b: 7, c: file, d: undefined, e: { nested: true }, f: [1, 2] });
    expect(form.get("a")).toBe("text");
    expect(form.get("b")).toBe("7");
    expect(form.get("c") instanceof Blob).toBe(true);
    expect(form.get("d")).toBeNull();
    expect(form.get("e")).toBeNull();
    expect(form.get("f")).toBeNull();
    expect(formData(undefined).get("x")).toBeNull();
    expect(formData("scalar").get("x")).toBeNull();
  });

  test("aborted reflects the signal state without narrowing surprises", () => {
    const controller = new AbortController();
    expect(aborted(undefined)).toBe(false);
    expect(aborted(controller.signal)).toBe(false);
    controller.abort();
    expect(aborted(controller.signal)).toBe(true);
  });

  test("sleep resolves in time and rejects on an aborted signal", async () => {
    await sleep(1);
    const already = new AbortController();
    already.abort();
    await expect(sleep(1000, already.signal)).rejects.toThrow("Aborted");
    const live = new AbortController();
    const raced = sleep(1000, live.signal).catch((err: unknown) => err);
    live.abort();
    expect(String(await raced)).toContain("Aborted");
  });
});

describe("client edge cases", () => {
  test("buildUrl uses the configured base and preserves the path prefix", () => {
    const client = new PowerToolsClient({ baseUrl: "https://example.test/api/utilities/" });
    expect(client.buildUrl("/CalculateSum").toString()).toBe(
      "https://example.test/api/utilities/CalculateSum"
    );
    expect(client.baseUrl).toBe("https://example.test/api/utilities/");
  });

  test("a Retry-After HTTP date is honoured and clamped", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? jsonResponse({ error: "wait" }, 429, { "Retry-After": past }) : jsonResponse({ result: 1 })
    );
    const client = new PowerToolsClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const start = Date.now();
    await expect(client.calculateSum({ decimals: 0, input: [1] })).resolves.toEqual({ result: 1 });
    expect(Date.now() - start).toBeLessThan(1_000);
    expect(calls).toHaveLength(2);
  });

  test("a malformed Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1
        ? jsonResponse({ error: "wait" }, 429, { "Retry-After": "later" })
        : jsonResponse({ result: 2 })
    );
    const client = new PowerToolsClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.calculateSine({ decimals: 0, input: 0 })).resolves.toEqual({ result: 2 });
    expect(calls).toHaveLength(2);
  });

  test("binary endpoints tolerate a JSON content type", async () => {
    const { fetch } = statefulFetch(() =>
      new Response(new Uint8Array([1, 2]), { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new PowerToolsClient({ fetch });
    const bytes = await client.textToSpeech({ text: "hi", type: "PlainText", voice: "en-US" });
    expect(Array.from(bytes)).toEqual([1, 2]);
  });

  test("multipart endpoints forward string files and omit optional fields", async () => {
    const { fetch, calls } = statefulFetch(() => new Response(new Uint8Array([9]), { status: 200 }));
    const client = new PowerToolsClient({ fetch });
    await client.resizeImage({ file: "raw", algorithm: "Bilinear", units: "Pixels" });
    const form = calls[0]?.body as FormData;
    expect(form.get("file")).toBe("raw");
    expect(form.get("algorithm")).toBe("Bilinear");
    expect(form.get("width")).toBeNull();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("a hanging request is aborted by the timeout and surfaced as AbortError", async () => {
    const { fetch } = statefulFetch((_url, init) => hangUntilAbort(init));
    const client = new PowerToolsClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    const error = await client.calculateTangent({ decimals: 1, input: 1 }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("ApiError carries status 0 for payload failures", async () => {
    const { fetch } = statefulFetch(() => textResponse("not json"));
    const client = new PowerToolsClient({ fetch, maxRetries: 0 });
    const error = await client.validateEmail({ source: "a@b.c" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
      expect(error.name).toBe("ApiError");
    }
  });
});

describe("MCP edge cases", () => {
  test("the default singletons expose every operation", () => {
    expect(MCP_SERVER.tools).toHaveLength(MCP_TOOLS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-apptigent.com-2021.1.01-openapi");
    expect(MCP_SERVER.version).toBe("2021.1.01");
    expect(MCP_SERVER.listTools().map((entry) => entry.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.method).toBe("POST");
    }
  });

  test("unknown tool names fail with a clear error and no network call", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ result: 1 }));
    const server = createMcpServer(new PowerToolsClient({ fetch }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
    expect(calls).toHaveLength(0);
  });

  test("schema validation reports the offending field path", async () => {
    const { fetch } = statefulFetch(() => jsonResponse({ result: 1 }));
    const server = createMcpServer(new PowerToolsClient({ fetch }));
    const result = await server.callTool("join_strings", {
      input: ["a"],
      separator: ",",
      lower: "maybe",
      trim: "true",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("lower:");
  });

  test("a 204 from a text tool yields an empty JSON envelope", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new PowerToolsClient({ fetch }));
    const result = await server.callTool("url_encode", { source: "a b" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("multipart tools round-trip binary payloads as base64", async () => {
    const { fetch, calls } = statefulFetch(() => new Response(new Uint8Array([255, 254]), { status: 200 }));
    const server = createMcpServer(new PowerToolsClient({ fetch }));
    const result = await server.callTool("convert_image", { file: "raw", format: "PNG" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { byteLength: number; base64: string };
    expect(parsed.byteLength).toBe(2);
    expect(parsed.base64.length).toBeGreaterThan(0);
    expect(calls[0]?.body instanceof FormData).toBe(true);
  });
});
