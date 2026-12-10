import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RecaptchaEnterpriseClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CreateAssessmentInput,
  DeleteKeyInput,
  MCP_TOOLS,
  createRecaptchaTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const KEY = {
  name: "projects/demo/keys/site-key",
  displayName: "Checkout",
  createTime: "2024-05-01T10:00:00Z",
  webSettings: {
    integrationType: "SCORE",
    allowedDomains: ["example.com"],
    allowAllDomains: false,
  },
};

const ASSESSMENT = {
  name: "projects/demo/assessments/a-1",
  tokenProperties: { valid: true, action: "checkout", hostname: "example.com" },
  riskAnalysis: { score: 0.9, reasons: ["AUTOMATION"] },
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 15 spec operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.method).toBe("string");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(typeof endpoint.operationId).toBe("string");
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one-to-one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const entry of MCP_TOOLS) {
      expect(sdkKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("create_assessment")?.path).toBe("/v1/{parent}/assessments");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("RecaptchaEnterpriseClient", () => {
  test("lists keys with pagination query parameters", async () => {
    const mock = makeFetch([jsonResponse({ keys: [KEY], nextPageToken: "next" })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "api-key-123" });
    const result = await client.listKeys({ parent: "projects/demo", pageSize: 5, pageToken: "abc" });

    expect(result.keys?.[0]?.displayName).toBe("Checkout");
    expect(result.nextPageToken).toBe("next");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://recaptchaenterprise.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo/keys");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("key")).toBe("api-key-123");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("creates an assessment with a JSON request body", async () => {
    const mock = makeFetch([jsonResponse(ASSESSMENT)]);
    const client = new RecaptchaEnterpriseClient({ fetch: mock.fetch });
    const result = await client.createAssessment({
      parent: "projects/demo",
      body: { event: { token: "token-value", siteKey: "site-key" } },
    });

    expect(result.riskAnalysis).toBeDefined();
    expect(result.tokenProperties?.valid).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/v1/projects/demo/assessments");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      event: { token: "token-value", siteKey: "site-key" },
    });
  });

  test("maps custom-method paths such as :retrieveLegacySecretKey", async () => {
    const mock = makeFetch([jsonResponse({ legacySecretKey: "legacy-secret" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.retrieveLegacySecretKey({ key: "projects/demo/keys/site-key" });

    expect(result.legacySecretKey).toBe("legacy-secret");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/keys/site-key:retrieveLegacySecretKey");
  });

  test("patches a key with an update mask", async () => {
    const mock = makeFetch([jsonResponse(KEY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.patchKey({
      name: "projects/demo/keys/site-key",
      updateMask: "displayName",
      body: { displayName: "Checkout" },
    });

    expect(result.name).toBe("projects/demo/keys/site-key");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("deletes a key using the DELETE verb", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteKey({ name: "projects/demo/keys/site-key" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo/keys/site-key");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ keys: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listKeys({ parent: "projects/demo" });

    expect(result.keys).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ relatedAccountGroups: [{ name: "projects/demo/relatedaccountgroups/g1" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listRelatedAccountGroups({ parent: "projects/demo" });

    expect(result.relatedAccountGroups?.[0]?.name).toBe("projects/demo/relatedaccountgroups/g1");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getKeyMetrics({ name: "projects/demo/keys/k/metrics" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listRelatedAccountGroups({ parent: "projects/demo" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal segments before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.deleteKey({ name: "projects/demo/../admin" })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("create_assessment handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(ASSESSMENT)]);
    const tools = createRecaptchaTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "create_assessment");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      parent: "projects/demo",
      assessment: { event: { token: "t" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ event: { token: "t" } });
  });

  test("annotate_assessment handler forwards the annotation body", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const configured = createRecaptchaTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "annotate_assessment"
    );
    expect(configured).toBeDefined();
    if (!configured) return;

    const parsed = configured.inputSchema.safeParse({
      name: "projects/demo/assessments/a-1",
      annotation: "FRAUDULENT",
      reasons: ["CHARGEBACK"],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await configured.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/assessments/a-1:annotate");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toMatchObject({
      annotation: "FRAUDULENT",
      reasons: ["CHARGEBACK"],
    });
    expect(configured.path).toBe("/v1/{name}:annotate");
  });

  test("handler rejects input that fails schema validation", async () => {
    const mock = makeFetch([jsonResponse(ASSESSMENT)]);
    const entry = createRecaptchaTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "list_keys"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ parent: "projects/demo", bogus: 1 })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("schemas reject missing required path parameters", () => {
    expect(DeleteKeyInput.safeParse({}).success).toBe(false);
    expect(CreateAssessmentInput.safeParse({ parent: "projects/demo" }).success).toBe(false);
  });

  test("schemas reject unknown properties and path traversal", () => {
    expect(DeleteKeyInput.safeParse({ name: "projects/demo/keys/k", unexpected: 1 }).success).toBe(
      false
    );
    expect(DeleteKeyInput.safeParse({ name: "projects/demo/../keys/k" }).success).toBe(false);
    expect(DeleteKeyInput.safeParse({ name: "projects/demo/keys/k" }).success).toBe(true);
  });
});
