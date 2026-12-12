import { describe, expect, test } from "bun:test";
import { HttpbinClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { fillPath, assertNoTraversal } from "../src/client";
import { decodeBody, readText } from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/transport";
import { errorResult, textResult } from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/mcp-core";
import { formBody } from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/methods-a";

describe("kit: path expansion", () => {
  test("fillPath encodes every placeholder", () => {
    expect(fillPath("/a/{x}/b/{y}", { x: "one two", y: 3 })).toBe("/a/one%20two/b/3");
  });

  test("fillPath rejects missing parameters", () => {
    expect(() => fillPath("/a/{x}", {})).toThrow("Missing path parameter: x");
  });

  test("fillPath rejects hostile segments", () => {
    expect(() => fillPath("/a/{x}", { x: "../../etc" })).toThrow("Path traversal blocked");
    expect(() => fillPath("/a/{x}", { x: "a\r\nb" })).toThrow("Unsafe path parameter");
  });

  test("assertNoTraversal accepts ordinary paths and rejects encoded traversal", () => {
    expect(() => assertNoTraversal("/anything/ok")).not.toThrow();
    expect(() => assertNoTraversal("/anything/%2e%2e/admin")).toThrow("Path traversal blocked");
  });
});

describe("kit: response decoding", () => {
  test("readText returns an empty string for a consumed body", async () => {
    const response = new Response("hello");
    await response.text();
    expect(await readText(response)).toBe("");
  });

  test("decodeBody supports arrayBuffer and blob decoders", async () => {
    const buffer = await decodeBody(new Response("abc"), "arrayBuffer", 1024, 8);
    expect(buffer).toBeInstanceOf(ArrayBuffer);
    expect(new TextDecoder().decode(buffer as ArrayBuffer)).toBe("abc");
    const blob = await decodeBody(new Response("xyz"), "blob", 1024, 8);
    expect(blob).toBeInstanceOf(Blob);
    expect(await (blob as Blob).text()).toBe("xyz");
  });

  test("decodeBody treats 304 as contentless", async () => {
    await expect(decodeBody(new Response(null, { status: 304 }), "auto", 1024, 8)).resolves.toBeNull();
    await expect(decodeBody(new Response(null, { status: 205 }), "text", 1024, 8)).resolves.toBe("");
  });

  test("decodeBody parses JSON content types", async () => {
    const response = new Response('{"a":1}', { headers: { "Content-Type": "application/json" } });
    await expect(decodeBody(response, "auto", 1024, 8)).resolves.toEqual({ a: 1 });
  });
});

describe("kit: MCP catalogue", () => {
  test("every endpoint has exactly one tool named after its operation", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(SDK_ENDPOINTS.map((endpoint) => `httpbin_${endpoint.operationId}`));
  });

  test("tool descriptions name the method and path of the operation", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "httpbin_getStatus");
    if (!tool) throw new Error("httpbin_getStatus tool missing");
    expect(tool.description).toContain("GET");
    expect(tool.description).toContain("/status/{codes}");
  });

  test("path parameter tools require their path key", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "httpbin_getAnythingParam");
    if (!tool) throw new Error("httpbin_getAnythingParam tool missing");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ anything: "x" }).success).toBe(true);
  });

  test("strict schemas reject unknown keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "httpbin_uuid");
    if (!tool) throw new Error("httpbin_uuid tool missing");
    expect(tool.inputSchema.safeParse({ extra: 1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({}).success).toBe(true);
  });

  test("servers created from the catalogue share the same tool count", () => {
    const server = createMcpServer(new HttpbinClient({ fetch: async () => new Response("{}") }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.version).toBe("0.9.2");
  });
});

describe("kit: results and form bodies", () => {
  test("textResult serialises objects, strings and buffers", () => {
    expect(textResult({ a: 1 }).content[0]?.text).toBe('{"a":1}');
    expect(textResult("plain").content[0]?.text).toBe("plain");
    expect(textResult(new TextEncoder().encode("buf").buffer).content[0]?.text).toBe("buf");
  });

  test("errorResult prefixes HTTP statuses and bounds the message", () => {
    const long = new Error("x".repeat(900));
    const plain = errorResult(long);
    expect(plain.isError).toBe(true);
    expect(plain.content[0]?.text.length).toBe(512);
    const unknownError = errorResult("not an error");
    expect(unknownError.content[0]?.text).toBe("Unknown error");
  });

  test("formBody encodes the url and optional status code", () => {
    expect(formBody({ url: "https://example.test/a b" })).toBe("url=https%3A%2F%2Fexample.test%2Fa+b");
    expect(formBody({ url: "/get", status_code: 307 })).toBe("url=%2Fget&status_code=307");
  });
});
