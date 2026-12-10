import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  HealthcareClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  findEndpoint,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

interface SpecOperation {
  readonly method: string;
  readonly path: string;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function specOperations(): SpecOperation[] {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-googleapis.com-healthcare-v1beta1-openapi.json"
  );
  const document = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const operations: SpecOperation[] = [];
  for (const [path, item] of Object.entries(document.paths ?? {})) {
    for (const method of methods) {
      if (item[method] && typeof item[method] === "object") {
        operations.push({ method: method.toUpperCase(), path });
      }
    }
  }
  return operations;
}

const BASE = "https://healthcare.test";

describe("SDK endpoint manifest", () => {
  test("declares every OpenAPI operation exactly once", () => {
    const expected = specOperations();
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(keys)).toEqual(new Set(expected.map((op) => `${op.method} ${op.path}`)));
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(findEndpoint("get", "/v1beta1/{name}/locations")?.operationId).toBe("healthcare.projects.locations.list");
    expect(findEndpoint("GET", "/v1beta1/unknown")).toBeUndefined();
  });
});

describe("HealthcareClient", () => {
  test("lists datasets with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ datasets: [{ name: "d1" }] }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const response = await client.datasetsList("projects/p/locations/l", { pageSize: 5, pageToken: "t1" });
    expect(response.datasets).toEqual([{ name: "d1" }]);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/l/datasets");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
  });

  test("keeps resource-name slashes but rejects traversal and CRLF", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "ok" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.fhirCapabilities("projects/p/locations/l/datasets/d/fhirStores/s");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/p/locations/l/datasets/d/fhirStores/s/fhir/metadata"
    );
    expect(() => buildUrl(BASE, "/v1beta1/{name}", { name: "projects/p/../../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/v1beta1/{name}", { name: "projects/p\r\nX-Evil: 1" })).toThrow();
    expect(() => buildUrl(BASE, "/v1beta1/{name}", {})).toThrow("Missing path parameter");
  });

  test("posts a FHIR bundle with a JSON content type", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ resourceType: "Bundle", type: "batch-response" }) }]);
    const client = new HealthcareClient({ baseUrl: BASE, fetch });
    const result = await client.fhirExecuteBundle("projects/p/locations/l/datasets/d/fhirStores/s", {
      resourceType: "Bundle",
      type: "batch",
    });
    expect(result.type).toBe("batch-response");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").type).toBe("batch");
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ name: "op" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const operation = await client.operationsGet("projects/p/locations/l/datasets/d/operations/o");
    expect(operation.name).toBe("op");
    expect(calls.length).toBe(2);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify({ consented: true }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const result = await client.consentStoresCheckDataAccess("projects/p/locations/l/datasets/d/consentStores/c", {
      dataId: "x",
    });
    expect(result.consented).toBe(true);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404 } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.messagesDelete("projects/p/locations/l/datasets/d/hl7V2Stores/s/messages/m");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ error: { code: 404 } });
    }
  });

  test("sends the bearer token and API key headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "ok" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, token: "ya29.token", apiKey: "AIza-key" });
    await client.dicomStoresGetMetrics("projects/p/locations/l/datasets/d/dicomStores/s");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer ya29.token");
    expect(calls[0]?.headers.get("x-goog-api-key")).toBe("AIza-key");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("repeats array query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ messages: [] }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.messagesBatchGet("projects/p/locations/l/datasets/d/hl7V2Stores/s", { ids: ["a", "b"] });
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("ids")).toEqual(["a", "b"]);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.iamGetPolicy("projects/p/locations/l/datasets/d/hl7V2Stores/s")).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "projects/p/locations/l" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("healthcare_locationsList", { name: "projects/p", pageSize: 1 }, context);
    expect(result).toEqual({ name: "projects/p/locations/l" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/locations");
    expect(url.searchParams.get("pageSize")).toBe("1");
  });

  test("passes DICOMweb paths through to the SDK", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ contentType: "application/dicom" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool(
      "healthcare_dicomWebStoreInstances",
      {
        parent: "projects/p/locations/l/datasets/d/dicomStores/s",
        dicomWebPath: "studies/1.2/series/3.4/instances",
        body: { contentType: "application/dicom" },
      },
      context
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/p/locations/l/datasets/d/dicomStores/s/dicomWeb/studies/1.2/series/3.4/instances"
    );
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("healthcare_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("healthcare_messagesDelete", { name: "" }, context)).rejects.toThrow();
    await expect(callTool("healthcare_messagesDelete", { name: "x", extra: 1 }, context)).rejects.toThrow();
  });

  test("applies the JSON body of a consent activation", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "consent", state: "ACTIVE" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "healthcare_consentsActivate",
      { name: "projects/p/locations/l/datasets/d/consentStores/c/consents/x", body: { ttl: "3600s" } },
      context
    );
    expect(result).toEqual({ name: "consent", state: "ACTIVE" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ttl: "3600s" });
  });
});
