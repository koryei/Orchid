import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TisaneClient, createClient } from "../src/client.js";
import {
  GetFamilyDetailsInput,
  ListWordSensesInput,
  MCP_TOOLS,
  createListFeatureValuesTool,
  createListHypernymsTool,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  apiKey: string | null;
}

const HYPERNYMS: [number, number, string][] = [
  [68126, 1, "the principal bad character in a film or work of fiction"],
  [155184, 1, "a member of the Jedi order in the Star Wars franchise"],
  [10258, 8, "an entity that has physical existence"],
];

const SENSES = [
  {
    families: [{ Key: 51804, Value: {}, definition: "a pasta made in northern Africa" }],
    features: [{ index: 1, value: "NOUN" }],
    frequency: 1,
    isLemma: true,
    legacyMapId: 58076,
    lemma: "couscous",
    lexemeId: 28041,
  },
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      apiKey: headers.get("Ocp-Apim-Subscription-Key"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all six OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /hypernyms",
      "GET /hyponyms",
      "GET /inflections",
      "GET /lm/family",
      "GET /senses",
      "GET /values",
    ]);
  });

  test("MCP_TOOLS mirrors every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("list_hypernyms")?.path).toBe("/hypernyms");
  });
});

describe("TisaneClient", () => {
  test("sends the subscription key header and query parameters", async () => {
    const mock = makeFetch([jsonResponse(HYPERNYMS)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.listHypernyms({ family: "68126", maxLevel: "3" });

    expect(result.length).toBe(3);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.apiKey).toBe("secret-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.tisane.ai");
    expect(url.pathname).toBe("/hypernyms");
    expect(url.searchParams.get("family")).toBe("68126");
    expect(url.searchParams.get("maxLevel")).toBe("3");
  });

  test("returns raw text for the text/plain hyponyms endpoint", async () => {
    const mock = makeFetch([textResponse("dog:1\ncat:2")]);
    const client = new TisaneClient({ fetch: mock.fetch, apiKey: "k" });
    const result = await client.listHyponyms({ family: "1", maxLevel: "2" });

    expect(result).toBe("dog:1\ncat:2");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/hyponyms");
  });

  test("parses family details and inflections", async () => {
    const family = { definition: "plot twist", description: "plot twist", hypernyms: [[49398, 1]] };
    const inflections = [{ features: [{ index: 9, value: "3" }], isLemma: true, text: "Штаты" }];
    const mock = makeFetch([jsonResponse(family), jsonResponse(inflections)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });

    const details = await client.getFamilyDetails({ id: "50078" });
    expect(details.definition).toBe("plot twist");
    expect(details.hypernyms?.[0]?.[0]).toBe(49398);

    const forms = await client.listInflectedForms({ language: "ru", lexeme: "1", family: "2" });
    expect(forms[0]?.text).toBe("Штаты");
    const url = new URL(mock.calls[1]?.url ?? "");
    expect(url.pathname).toBe("/inflections");
    expect(url.searchParams.get("language")).toBe("ru");
  });

  test("parses word senses and feature values", async () => {
    const mock = makeFetch([jsonResponse(SENSES), jsonResponse(["ada", "bitcoin"])]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });

    const senses = await client.listWordSenses({ language: "en", word: "couscous" });
    expect(senses[0]?.lemma).toBe("couscous");
    expect(senses[0]?.families?.[0]?.Key).toBe(51804);

    const values = await client.listFeatureValues({
      language: "en",
      type: "Semantics",
      description: "entity subtype",
    });
    expect(values).toEqual(["ada", "bitcoin"]);
    const url = new URL(mock.calls[1]?.url ?? "");
    expect(url.pathname).toBe("/values");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(HYPERNYMS),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const result = await client.listHypernyms({ family: "1", maxLevel: "1" });

    expect(result.length).toBe(3);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(HYPERNYMS),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listHypernyms({ family: "1", maxLevel: "1" });

    expect(result.length).toBe(3);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.getFamilyDetails({ id: "1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([textResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });

    await expect(client.listWordSenses({ language: "en", word: "x" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(HYPERNYMS)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listHypernyms({ family: "1", maxLevel: "1" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in the api key header", async () => {
    const mock = makeFetch([jsonResponse(HYPERNYMS)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k\r\nX-Evil: 1" });

    await expect(client.listHypernyms({ family: "1", maxLevel: "1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_hypernyms handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(HYPERNYMS)]);
    const tool = createListHypernymsTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ family: "68126", maxLevel: "1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.[0]).toBe(68126);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("family")).toBe("68126");
  });

  test("list_feature_values handler reaches /values", async () => {
    const mock = makeFetch([jsonResponse(["visa", "mastercard"])]);
    const tool = createListFeatureValuesTool({ fetch: mock.fetch, apiKey: "k" });
    const result = await tool.handler({ language: "en", type: "Semantics", description: "entity subtype" });

    expect(result).toEqual(["visa", "mastercard"]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/values");
  });

  test("createTools builds a handler for every endpoint", () => {
    const tools = createTools({ apiKey: "k" });
    expect(tools.length).toBe(6);
    for (const tool of tools) {
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schemas reject empty and unknown properties", () => {
    expect(ListWordSensesInput.safeParse({ language: "", word: "x" }).success).toBe(false);
    expect(GetFamilyDetailsInput.safeParse({ id: "1", extra: true }).success).toBe(false);
    expect(GetFamilyDetailsInput.safeParse({ id: "1" }).success).toBe(true);
  });
});
