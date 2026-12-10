/**
 * MCP-level chaos tests: schema rejection, dispatch under throttling and
 * error propagation through tool handlers.
 */
import { describe, expect, test } from "bun:test";
import { CloudDirectoryApiError, CloudDirectoryClient, MCP_TOOLS, callTool, findTool } from "../src/index";
import { DIRECTORY_ARN, jsonResponse, mockFetch, rejection } from "./helpers";

function clientWith(fetchImpl: typeof globalThis.fetch, maxRetries = 2): CloudDirectoryClient {
  return new CloudDirectoryClient({
    baseUrl: "https://example.test",
    fetch: fetchImpl,
    retryBaseDelayMs: 1,
    maxRetries,
  });
}

describe("MCP tool robustness", () => {
  test("every tool exposes a strict schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(66);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("findTool returns undefined for unknown names", () => {
    expect(findTool("NoSuchTool")).toBeUndefined();
    expect(findTool("GetDirectory")?.name).toBe("GetDirectory");
  });

  test("tool dispatch succeeds after a throttled retry", async () => {
    const mock = mockFetch((request) =>
      request.attempt === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
        : jsonResponse({ Directory: { Name: "example" } })
    );
    const result = await callTool("GetDirectory", { directoryArn: DIRECTORY_ARN }, clientWith(mock.fetch));
    expect(result).toEqual({ Directory: { Name: "example" } });
    expect(mock.requests.length).toBe(2);
  });

  test("tool dispatch surfaces typed API errors", async () => {
    const mock = mockFetch(() => jsonResponse({ message: "ResourceNotFound" }, 404));
    const error = await rejection(
      callTool("GetDirectory", { directoryArn: DIRECTORY_ARN }, clientWith(mock.fetch))
    );
    expect(error).toBeInstanceOf(CloudDirectoryApiError);
    expect((error as CloudDirectoryApiError).status).toBe(404);
  });

  test("schema violations are rejected before any HTTP call", async () => {
    const mock = mockFetch(() => jsonResponse({}));
    const error = await rejection(
      callTool("GetDirectory", { directoryArn: "" }, clientWith(mock.fetch))
    );
    expect(error.name).toBe("ZodError");
    expect(mock.requests.length).toBe(0);
  });

  test("unknown fields are stripped from tool input", async () => {
    const mock = mockFetch(() => jsonResponse({ SchemaArn: "arn:aws:clouddirectory:us-east-1:1:schema/1.0" }));
    await callTool("CreateSchema", { Name: "dev", Extra: "dropped" }, clientWith(mock.fetch));
    expect(JSON.parse(mock.requests[0]?.body ?? "{}")).toEqual({ Name: "dev" });
  });

  test("consistency level flows from tool input to header", async () => {
    const mock = mockFetch(() => jsonResponse({ Children: {} }));
    await callTool(
      "ListObjectChildren",
      {
        directoryArn: DIRECTORY_ARN,
        consistencyLevel: "EVENTUAL",
        ObjectReference: { Selector: "/root" },
      },
      clientWith(mock.fetch)
    );
    expect(mock.requests[0]?.headers.get("x-amz-consistency-level")).toBe("EVENTUAL");
    expect(mock.requests[0]?.headers.get("x-amz-data-partition")).toBe(DIRECTORY_ARN);
  });

  test("maxResults bound is enforced by the tool schema", () => {
    const tool = findTool("ListTagsForResource");
    expect(tool?.inputSchema.safeParse({ ResourceArn: DIRECTORY_ARN, MaxResults: 10 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ResourceArn: DIRECTORY_ARN, MaxResults: 50 }).success).toBe(true);
  });

  test("empty 204 response from a tool dispatch resolves to undefined", async () => {
    const mock = mockFetch(() => new Response(null, { status: 204 }));
    const result = await callTool(
      "DeleteObject",
      { directoryArn: DIRECTORY_ARN, ObjectReference: { Selector: "/root" } },
      clientWith(mock.fetch)
    );
    expect(result).toBeUndefined();
  });
});
