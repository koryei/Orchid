import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathValue,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const specEndpoints = [
  "POST /v1/{consentStore}:checkDataAccess",
  "POST /v1/{consentStore}:evaluateUserConsents",
  "POST /v1/{consentStore}:queryAccessibleData",
  "DELETE /v1/{name}",
  "GET /v1/{name}",
  "PATCH /v1/{name}",
  "PUT /v1/{name}",
  "GET /v1/{name}/$everything",
  "DELETE /v1/{name}/$purge",
  "GET /v1/{name}/_history",
  "GET /v1/{name}/fhir/metadata",
  "GET /v1/{name}/locations",
  "GET /v1/{name}/operations",
  "POST /v1/{name}:activate",
  "POST /v1/{name}:archive",
  "POST /v1/{name}:cancel",
  "DELETE /v1/{name}:deleteRevision",
  "POST /v1/{name}:export",
  "GET /v1/{name}:getDICOMStoreMetrics",
  "GET /v1/{name}:getFHIRStoreMetrics",
  "GET /v1/{name}:getHL7v2StoreMetrics",
  "POST /v1/{name}:import",
  "GET /v1/{name}:listRevisions",
  "POST /v1/{name}:reject",
  "POST /v1/{name}:revoke",
  "POST /v1/{name}:rollback",
  "POST /v1/{nlpService}:analyzeEntities",
  "GET /v1/{parent}/attributeDefinitions",
  "POST /v1/{parent}/attributeDefinitions",
  "GET /v1/{parent}/consentArtifacts",
  "POST /v1/{parent}/consentArtifacts",
  "GET /v1/{parent}/consentStores",
  "POST /v1/{parent}/consentStores",
  "GET /v1/{parent}/consents",
  "POST /v1/{parent}/consents",
  "GET /v1/{parent}/datasets",
  "POST /v1/{parent}/datasets",
  "GET /v1/{parent}/dicomStores",
  "POST /v1/{parent}/dicomStores",
  "DELETE /v1/{parent}/dicomWeb/{dicomWebPath}",
  "GET /v1/{parent}/dicomWeb/{dicomWebPath}",
  "POST /v1/{parent}/dicomWeb/{dicomWebPath}",
  "POST /v1/{parent}/fhir",
  "POST /v1/{parent}/fhir/_search",
  "POST /v1/{parent}/fhir/{resourceType}/_search",
  "DELETE /v1/{parent}/fhir/{type}",
  "PATCH /v1/{parent}/fhir/{type}",
  "POST /v1/{parent}/fhir/{type}",
  "PUT /v1/{parent}/fhir/{type}",
  "POST /v1/{parent}/fhir/{type}/$validate",
  "GET /v1/{parent}/fhirStores",
  "POST /v1/{parent}/fhirStores",
  "GET /v1/{parent}/hl7V2Stores",
  "POST /v1/{parent}/hl7V2Stores",
  "GET /v1/{parent}/messages",
  "POST /v1/{parent}/messages",
  "POST /v1/{parent}/messages:ingest",
  "GET /v1/{parent}/userDataMappings",
  "POST /v1/{parent}/userDataMappings",
  "GET /v1/{resource}:getIamPolicy",
  "POST /v1/{resource}:setIamPolicy",
  "POST /v1/{resource}:testIamPermissions",
  "GET /v1/{series}:getSeriesMetrics",
  "POST /v1/{sourceDataset}:deidentify",
  "POST /v1/{sourceStore}:deidentify",
  "GET /v1/{study}:getStudyMetrics",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(specEndpoints);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(specEndpoints.length);
  });
});

describe("OrchidClient", () => {
  test("lists datasets with a bearer token and page query parameters", async () => {
    const payload = { datasets: [{ name: "projects/p/locations/us/datasets/d1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.call("healthcare.projects.locations.datasets.list", {
      pathParams: { parent: "projects/p/locations/us" },
      query: { pageSize: 25 },
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://healthcare.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/p/locations/us/datasets");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("posts a JSON body for FHIR resource creation", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceType: "Patient", id: "p1" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const parent = "projects/p/locations/us/datasets/d/fhirStores/s";
    await client.call("healthcare.projects.locations.datasets.fhirStores.fhir.create", {
      pathParams: { parent, type: "Patient" },
      body: { resourceType: "Patient", name: [{ family: "Doe" }] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/v1/${parent}/fhir/Patient`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      resourceType: "Patient",
      name: [{ family: "Doe" }],
    });
  });

  test("keeps DICOMweb path parameters multi-segment and rejects traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const parent = "projects/p/locations/us/datasets/d/dicomStores/ds";
    await client.call("healthcare.projects.locations.datasets.dicomStores.studies.series.instances.delete", {
      pathParams: { parent, dicomWebPath: "studies/1.2.3/series/4.5.6/instances/7.8.9" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${parent}/dicomWeb/studies/1.2.3/series/4.5.6/instances/7.8.9`);
    expect(calls[0]?.method).toBe("DELETE");
    expect(() => encodePathValue("studies/../../secrets")).toThrow("Path traversal segment rejected");
    expect(() => encodePathValue("studies/bad\r\nInjected: 1")).toThrow("Invalid CRLF sequence");
  });

  test("sends an API key query parameter when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/us" }));
    const client = new OrchidClient({ fetch, apiKey: "api-key-value" });
    await client.call("healthcare.projects.locations.list", { pathParams: { name: "projects/p" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations");
    expect(url.searchParams.get("key")).toBe("api-key-value");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("healthcare.projects.locations.datasets.operations.list", { pathParams: { name: "projects/p" } })
    ).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("healthcare.projects.locations.datasets.operations.get", { pathParams: { name: "projects/p/operations/o" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(
      client.call("healthcare.projects.locations.datasets.consentStores.list", { pathParams: { parent: "projects/p" } })
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.call("healthcare.projects.locations.list", { pathParams: { name: "projects/p" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal and rejects unknown operations", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("healthcare.projects.locations.list", { pathParams: { name: "projects/p" }, signal: controller.signal })
    ).rejects.toThrow("aborted");
    await expect(client.call("healthcare.unknown.operation")).rejects.toThrow("Unknown operationId");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/p" })).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() => https.buildUrl("/v1/{name}/locations")).toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(specEndpoints);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(specEndpoints.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("validates required path parameters through the Zod schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId.endsWith("datasets.list"));
    if (!tool) {
      throw new Error("datasets.list tool missing");
    }
    expect(tool.inputSchema.safeParse({ pathParams: {} }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ pathParams: { parent: "projects/p/locations/us" } }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ consents: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId.endsWith("consentStores.consents.list" ) && entry.method === "GET");
    if (!tool) {
      throw new Error("consents list tool missing");
    }
    const result = await tool.handler({
      pathParams: { parent: "projects/p/locations/us/datasets/d/consentStores/cs" },
      query: { pageSize: 5 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"consents\":[]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("handler reports HTTP failures and invalid input as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("datasets_list", { pathParams: {} });
    expect(invalid.isError).toBe(true);
    const forbidden = await server.callTool("datasets_list", { pathParams: { parent: "projects/p/locations/us" } });
    expect(forbidden.isError).toBe(true);
    expect(forbidden.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(specEndpoints.length);
  });
});
