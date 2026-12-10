import { describe, expect, test } from "bun:test";
import { ApiError, LanguageToolClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  AddWordInput,
  CheckTextInput,
  MCP_TOOLS,
  createAddWordTool,
  createCheckTextTool,
  createDeleteWordTool,
  createListLanguagesTool,
  createListWordsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body?: string;
  contentType?: string;
}

const CHECK_RESULT = {
  software: { name: "LanguageTool", version: "6.4", buildDate: "2024-03-27", apiVersion: 1, premium: false },
  language: {
    name: "English (US)",
    code: "en-US",
    detectedLanguage: { name: "English (US)", code: "en-US" },
  },
  matches: [
    {
      message: "Possible spelling mistake found.",
      shortMessage: "Spelling",
      offset: 4,
      length: 8,
      replacements: [{ value: "language" }, { value: "Language" }],
      context: { text: "This languge tool", offset: 4, length: 8 },
      sentence: "This languge tool works.",
      rule: {
        id: "MORFOLOGIK_RULE_EN_US",
        description: "Possible spelling mistake",
        issueType: "misspelling",
        category: { id: "TYPOS", name: "Possible Typo" },
        urls: [{ value: "https://example.test/rule" }],
      },
    },
  ],
};

const LANGUAGES = [
  { name: "English (US)", code: "en", longCode: "en-US" },
  { name: "French", code: "fr", longCode: "fr" },
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      contentType: headers.get("Content-Type") ?? undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sdkKeys).toEqual(
      ["GET /languages", "GET /words", "POST /check", "POST /words/add", "POST /words/delete"].sort()
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
    }

    expect(MCP_TOOLS.length).toBe(5);
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("check_text")?.path).toBe("/check");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("LanguageToolClient", () => {
  test("checkText posts a form body with language, text and rule filters", async () => {
    const mock = makeFetch([jsonResponse(CHECK_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkText({
      language: "en-US",
      text: "This languge tool works.",
      disabledRules: "MORFOLOGIK_RULE_EN_US",
      enabledOnly: true,
      level: "picky",
    });

    expect(result.matches?.[0]?.rule?.id).toBe("MORFOLOGIK_RULE_EN_US");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.languagetoolplus.com");
    expect(url.pathname).toBe("/v2/check");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("language")).toBe("en-US");
    expect(form.get("text")).toBe("This languge tool works.");
    expect(form.get("disabledRules")).toBe("MORFOLOGIK_RULE_EN_US");
    expect(form.get("enabledOnly")).toBe("true");
    expect(form.get("level")).toBe("picky");
    expect(form.get("apiKey")).toBeNull();
  });

  test("checkText requires language and either text or data", async () => {
    const mock = makeFetch([jsonResponse(CHECK_RESULT)]);
    const client = new LanguageToolClient({ fetch: mock.fetch });

    await expect(client.checkText({ language: "", text: "x" })).rejects.toThrow("language is required");
    await expect(client.checkText({ language: "en-US" })).rejects.toThrow("either text or data is required");
    expect(mock.calls.length).toBe(0);
  });

  test("listLanguages returns the parsed language array from a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(LANGUAGES)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const languages = await client.listLanguages();

    expect(languages.length).toBe(2);
    expect(languages[1]?.longCode).toBe("fr");
    expect(mock.calls[0]?.url).toBe("https://example.test/languages");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("listWords sends offset, limit, username, apiKey and dicts as query parameters", async () => {
    const mock = makeFetch([jsonResponse({ words: ["Orchid", "Atrui"] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWords({
      username: "user@example.test",
      apiKey: "secret-key",
      offset: 5,
      limit: 20,
      dicts: "en_US",
    });

    expect(result.words).toEqual(["Orchid", "Atrui"]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/words");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("username")).toBe("user@example.test");
    expect(url.searchParams.get("apiKey")).toBe("secret-key");
    expect(url.searchParams.get("dicts")).toBe("en_US");
  });

  test("addWord and deleteWord post their form fields to the dictionary endpoints", async () => {
    const mock = makeFetch([jsonResponse({ added: true }), jsonResponse({ deleted: false })]);
    const client = createClient({ fetch: mock.fetch });

    const added = await client.addWord({ word: "Orchid", username: "u", apiKey: "k", dict: "custom" });
    const deleted = await client.deleteWord({ word: "Orchid", username: "u", apiKey: "k" });

    expect(added.added).toBe(true);
    expect(deleted.deleted).toBe(false);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v2/words/add");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/v2/words/delete");
    const addForm = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(addForm.get("word")).toBe("Orchid");
    expect(addForm.get("dict")).toBe("custom");
    const deleteForm = new URLSearchParams(mock.calls[1]?.body ?? "");
    expect(deleteForm.get("word")).toBe("Orchid");
    expect(deleteForm.get("dict")).toBeNull();
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "too many requests" }, 429, { "Retry-After": "0" }),
      jsonResponse(LANGUAGES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const languages = await client.listLanguages();

    expect(languages.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(CHECK_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.checkText({ language: "en-US", text: "hi" });

    expect(result.language?.code).toBe("en-US");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad language" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.checkText({ language: "xx", text: "hi" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when an ok response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listLanguages()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection and non-http base URLs", async () => {
    const mock = makeFetch([jsonResponse(LANGUAGES)]);
    const injected = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(injected.listLanguages()).rejects.toThrow("Invalid CRLF sequence");

    const fileClient = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(fileClient.listLanguages()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("check_text validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(CHECK_RESULT)]);
    const tool = createCheckTextTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ language: "en-US", text: "This languge tool works." });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.matches?.[0]?.replacements?.[0]?.value).toBe("language");
    const form = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(form.get("language")).toBe("en-US");
  });

  test("list_languages and list_words handlers reach their endpoints", async () => {
    const mock = makeFetch([jsonResponse(LANGUAGES), jsonResponse({ words: ["Orchid"] })]);
    const languages = await createListLanguagesTool({ fetch: mock.fetch }).handler({});
    const words = await createListWordsTool({ fetch: mock.fetch }).handler({
      username: "u",
      apiKey: "k",
      limit: 1,
    });

    expect(languages[0]?.code).toBe("en");
    expect(words.words).toEqual(["Orchid"]);
    expect(new URL(mock.calls[1]?.url ?? "").searchParams.get("limit")).toBe("1");
  });

  test("add_word and delete_word handlers post to their endpoints", async () => {
    const mock = makeFetch([jsonResponse({ added: true }), jsonResponse({ deleted: true })]);
    const added = await createAddWordTool({ fetch: mock.fetch }).handler({
      word: "Orchid",
      username: "u",
      apiKey: "k",
    });
    const deleted = await createDeleteWordTool({ fetch: mock.fetch }).handler({
      word: "Orchid",
      username: "u",
      apiKey: "k",
    });

    expect(added.added).toBe(true);
    expect(deleted.deleted).toBe(true);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v2/words/add");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/v2/words/delete");
  });

  test("schemas reject empty required fields and unknown properties", () => {
    expect(CheckTextInput.safeParse({ language: "" }).success).toBe(false);
    expect(CheckTextInput.safeParse({ language: "en-US", unexpected: true }).success).toBe(false);
    expect(CheckTextInput.safeParse({ language: "en-US", level: "extreme" }).success).toBe(false);
    expect(AddWordInput.safeParse({ word: "Orchid", username: "u" }).success).toBe(false);
  });
});
