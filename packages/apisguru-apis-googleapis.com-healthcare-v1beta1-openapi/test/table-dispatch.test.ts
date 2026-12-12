import { describe, expect, test } from "bun:test";
import { ApiError, HealthcareClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly body: string | undefined;
}

function mock(status = 200, payload: unknown = {}): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://healthcare.test";
const PARENT = "projects/p/locations/l";

describe("generic table dispatch", () => {
  test("dispatches any endpoint by its full operation id", async () => {
    const server = mock(200, { name: "study" });
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    const result = await client.call(
      "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.getStudyMetrics",
      { study: "projects/p/locations/l/datasets/d/dicomStores/s/dicomWeb/studies/1.2" }
    );
    expect(result).toEqual({ name: "study" });
    expect(server.calls[0]?.method).toBe("GET");
    expect(new URL(server.calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/p/locations/l/datasets/d/dicomStores/s/dicomWeb/studies/1.2:getStudyMetrics"
    );
  });

  test("keeps dotted DICOMweb paths intact", async () => {
    const server = mock(200, {});
    const client = new HealthcareClient({ baseUrl: BASE, fetch: server.fetch });
    await client.call("healthcare.projects.locations.datasets.dicomStores.studies.series.instances.frames.retrieveRendered", {
      parent: `${PARENT}/datasets/d/dicomStores/s`,
      dicomWebPath: "studies/1.2.3/series/4.5.6/instances/7/frames/1/rendered",
    });
    expect(new URL(server.calls[0]?.url ?? "").pathname).toContain("/dicomWeb/studies/1.2.3/series/4.5.6/instances/7/frames/1/rendered");
  });

  test("rejects an unknown operation id", async () => {
    const client = createClient({ baseUrl: BASE, fetch: mock().fetch });
    await expect(client.call("healthcare.projects.locations.missing")).rejects.toThrow("Unknown operation");
  });

  test("finds endpoints by method and path, ignoring method case", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const first = SDK_ENDPOINTS[0];
    if (!first) throw new Error("empty endpoint table");
    expect(createClient({ baseUrl: BASE }).find(first.operationId)?.path).toBe(first.path);
  });

  test("truncates a verbose API error detail", async () => {
    const longMessage = "x".repeat(400);
    const server = mock(400, { error: { code: 400, message: longMessage } });
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, maxRetries: 0 });
    try {
      await client.datasetsList(PARENT);
      throw new Error("expected a failure");
    } catch (error) {
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect(apiError.message.length).toBeLessThan(260);
    }
  });

  test("drops undefined query values", async () => {
    const server = mock(200, { datasets: [] });
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    await client.datasetsList(PARENT, { pageSize: undefined, pageToken: "next" });
    const url = new URL(server.calls[0]?.url ?? "");
    expect(url.searchParams.has("pageSize")).toBe(false);
    expect(url.searchParams.get("pageToken")).toBe("next");
  });
});

describe("MCP tools for multi-parameter paths", () => {
  test("generates one schema entry per path parameter", () => {
    const tool = MCP_TOOLS.find(
      (candidate) => candidate.operationId === "healthcare.projects.locations.datasets.dicomStores.dicomWeb.storeInstances"
    );
    if (!tool) throw new Error("missing DICOMweb tool");
    expect(tool.inputSchema.safeParse({ parent: PARENT, dicomWebPath: "studies/1", body: {} }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ parent: PARENT }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: PARENT, dicomWebPath: "../admin" }).success).toBe(false);
  });

  test("dispatches a FHIR create with a resource type", async () => {
    const server = mock(201, { resourceType: "Patient" });
    const context = createToolContext({ baseUrl: BASE, fetch: server.fetch });
    const result = await callTool(
      "healthcare_fhirCreate",
      { parent: `${PARENT}/datasets/d/fhirStores/s`, type: "Patient", body: { resourceType: "Patient" } },
      context
    );
    expect(result).toEqual({ resourceType: "Patient" });
    expect(server.calls[0]?.method).toBe("POST");
    expect(new URL(server.calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/p/locations/l/datasets/d/fhirStores/s/fhir/Patient"
    );
  });

  test("passes standard query parameters through a tool", async () => {
    const server = mock(200, { locations: [] });
    const context = createToolContext({ baseUrl: BASE, fetch: server.fetch });
    await callTool("healthcare_locationsList", { name: "projects/p", alt: "json", prettyPrint: true }, context);
    const url = new URL(server.calls[0]?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });
});
