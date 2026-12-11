import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { TranscribeApiError, TranscribeClient, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";
import { MockTranscribeServer } from "./mock-server";

let server: MockTranscribeServer;

beforeEach(() => {
  server = new MockTranscribeServer().start();
});

afterEach(() => {
  server.stop();
});

function client(
  overrides: Partial<ConstructorParameters<typeof TranscribeClient>[0]> = {}
): TranscribeClient {
  return new TranscribeClient({
    baseUrl: server.url,
    retryBaseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}

/** Tools whose every input field is optional. */
const OPTIONAL_ONLY = new Set([
  "ListCallAnalyticsCategories",
  "ListCallAnalyticsJobs",
  "ListLanguageModels",
  "ListMedicalTranscriptionJobs",
  "ListMedicalVocabularies",
  "ListTranscriptionJobs",
  "ListVocabularies",
  "ListVocabularyFilters",
]);

describe("stateful chaos: MCP dispatch", () => {
  test("an MCP tool handler survives a 429 before succeeding", async () => {
    server.push(
      { type: "text", status: 429, body: "slow", headers: { "Retry-After": "0" } },
      { type: "json", status: 200, body: { Vocabulary: { VocabularyName: "v1" } } }
    );
    const res = (await callTool("GetVocabulary", { VocabularyName: "v" }, client())) as JsonObject;
    expect(res.Vocabulary).toEqual({ VocabularyName: "v1" });
    expect(server.requests[0]?.target).toBe("Transcribe.GetVocabulary");
  });

  test("an MCP tool handler surfaces the API error after retries", async () => {
    server.repeat(3, { type: "text", status: 503, body: "down" });
    await expect(
      callTool("GetVocabulary", { VocabularyName: "v" }, client())
    ).rejects.toBeInstanceOf(TranscribeApiError);
  });

  test("MCP schemas accept an empty payload exactly when every field is optional", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(OPTIONAL_ONLY.has(tool.name));
    }
    expect(OPTIONAL_ONLY.size).toBeGreaterThan(0);
  });

  test("MCP schemas reject unknown keys for every tool", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unrelated: true }).success).toBe(false);
    }
  });

  test("every MCP handler rejects invalid input before touching the network", async () => {
    const c = client();
    for (const tool of MCP_TOOLS) {
      await expect(tool.handler({ unrelated: true }, c)).rejects.toThrow();
    }
    expect(server.requests).toHaveLength(0);
  });
});
