import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Artifact,
  type ArtifactList,
  type Blueprint,
  type BlueprintList,
  type FetchLike,
  type PublishedBlueprint,
  type PublishedBlueprintList,
  type ResourceProviderOperationList,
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

function firstCall(calls: readonly Recorded[]): Recorded {
  const call = calls[0];
  if (!call) {
    throw new Error("expected at least one recorded call");
  }
  return call;
}

const BLUEPRINT: Blueprint = {
  id: "/providers/Microsoft.Management/managementGroups/mg/providers/Microsoft.Blueprint/blueprints/simple",
  name: "simple",
  type: "Microsoft.Blueprint/blueprints",
  properties: {
    description: "blueprint with a template artifact",
    targetScope: "subscription",
    parameters: { costCenter: { type: "string" } },
    resourceGroups: { storageRG: { name: "storage-rg" } },
  },
};

const ARTIFACT: Artifact = {
  id: "/providers/Microsoft.Management/managementGroups/mg/providers/Microsoft.Blueprint/blueprints/simple/artifacts/storageTemplate",
  name: "storageTemplate",
  type: "Microsoft.Blueprint/blueprints/artifacts",
  kind: "template",
  properties: { resourceGroup: "storageRG", template: { contentVersion: "1.0.0.0" } },
};

const BLUEPRINT_LIST: BlueprintList = { value: [BLUEPRINT], nextLink: "https://next.example.test/page2" };

const ARTIFACT_LIST: ArtifactList = { value: [ARTIFACT] };

const PUBLISHED: PublishedBlueprint = {
  id: "/providers/Microsoft.Management/managementGroups/mg/providers/Microsoft.Blueprint/blueprints/simple/versions/v1",
  name: "v1",
  type: "Microsoft.Blueprint/blueprints/versions",
  properties: { blueprintName: "simple", targetScope: "subscription" },
};

const PUBLISHED_LIST: PublishedBlueprintList = { value: [PUBLISHED] };

const OPERATIONS: ResourceProviderOperationList = {
  value: [{ name: "Microsoft.Blueprint/blueprints/read", display: { provider: "Microsoft Blueprint" } }],
};

const MG = { managementGroupName: "mg" };
const BP = { managementGroupName: "mg", blueprintName: "simple" };
const ART = { managementGroupName: "mg", blueprintName: "simple", artifactName: "storageTemplate" };
const VER = { managementGroupName: "mg", blueprintName: "simple", versionId: "v1" };
const VART = {
  managementGroupName: "mg",
  blueprintName: "simple",
  versionId: "v1",
  artifactName: "storageTemplate",
};

const BLUEPRINTS_TEMPLATE =
  "/providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints";
const BLUEPRINTS_RESOLVED =
  "/providers/Microsoft.Management/managementGroups/mg/providers/Microsoft.Blueprint/blueprints";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Blueprint/operations",
      `GET ${BLUEPRINTS_TEMPLATE}`,
      `DELETE ${BLUEPRINTS_TEMPLATE}/{blueprintName}`,
      `GET ${BLUEPRINTS_TEMPLATE}/{blueprintName}`,
      `PUT ${BLUEPRINTS_TEMPLATE}/{blueprintName}`,
      `GET ${BLUEPRINTS_TEMPLATE}/{blueprintName}/artifacts`,
      `DELETE ${BLUEPRINTS_TEMPLATE}/{blueprintName}/artifacts/{artifactName}`,
      `GET ${BLUEPRINTS_TEMPLATE}/{blueprintName}/artifacts/{artifactName}`,
      `PUT ${BLUEPRINTS_TEMPLATE}/{blueprintName}/artifacts/{artifactName}`,
      `GET ${BLUEPRINTS_TEMPLATE}/{blueprintName}/versions`,
      `DELETE ${BLUEPRINTS_TEMPLATE}/{blueprintName}/versions/{versionId}`,
      `GET ${BLUEPRINTS_TEMPLATE}/{blueprintName}/versions/{versionId}`,
      `PUT ${BLUEPRINTS_TEMPLATE}/{blueprintName}/versions/{versionId}`,
      `GET ${BLUEPRINTS_TEMPLATE}/{blueprintName}/versions/{versionId}/artifacts`,
      `GET ${BLUEPRINTS_TEMPLATE}/{blueprintName}/versions/{versionId}/artifacts/{artifactName}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    const call = firstCall(calls);
    const url = new URL(call.url);
    expect(call.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Blueprint/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-11-preview");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("blueprintsList interpolates and encodes management group names", async () => {
    const { fetch, calls } = mockFetch(() => json(BLUEPRINT_LIST));
    const client = createClient({ fetch });
    const result = await client.blueprintsList({ managementGroupName: "mg name" });
    expect(result).toEqual(BLUEPRINT_LIST);
    expect(new URL(firstCall(calls).url).pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/mg%20name/providers/Microsoft.Blueprint/blueprints"
    );
  });

  test("blueprintsGet and blueprintsDelete use GET and DELETE on the blueprint path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(BLUEPRINT) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const got = await client.blueprintsGet(BP);
    expect(got).toEqual(BLUEPRINT);
    const deleted = await client.blueprintsDelete(BP);
    expect(deleted).toBeUndefined();
    expect(firstCall(calls).method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(firstCall(calls).url).pathname).toBe(`${BLUEPRINTS_RESOLVED}/simple`);
  });

  test("blueprintsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(BLUEPRINT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.blueprintsCreateOrUpdate(BP, BLUEPRINT);
    expect(result.properties.targetScope).toBe("subscription");
    const call = firstCall(calls);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "null")).toEqual(BLUEPRINT);
  });

  test("artifacts operations cover list, get, put and delete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json(ARTIFACT_LIST);
      if (call === 2) return json(ARTIFACT);
      if (call === 3) return json(ARTIFACT, 201);
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    expect(await client.artifactsList(BP)).toEqual(ARTIFACT_LIST);
    expect(await client.artifactsGet(ART)).toEqual(ARTIFACT);
    expect(await client.artifactsCreateOrUpdate(ART, ARTIFACT)).toEqual(ARTIFACT);
    expect(await client.artifactsDelete(ART)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BLUEPRINTS_RESOLVED}/simple/artifacts/storageTemplate`);
  });

  test("published blueprint operations cover list, get, publish and delete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json(PUBLISHED_LIST);
      if (call === 2) return json(PUBLISHED);
      if (call === 3) return json(PUBLISHED, 201);
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    expect(await client.publishedBlueprintsList(BP)).toEqual(PUBLISHED_LIST);
    expect(await client.publishedBlueprintsGet(VER)).toEqual(PUBLISHED);
    expect(await client.publishedBlueprintsCreate(VER)).toEqual(PUBLISHED);
    expect(await client.publishedBlueprintsDelete(VER)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("published artifact operations cover list and get", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ARTIFACT_LIST) : json(ARTIFACT)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.publishedArtifactsList(VER)).toEqual(ARTIFACT_LIST);
    expect(await client.publishedArtifactsGet(VART)).toEqual(ARTIFACT);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${BLUEPRINTS_RESOLVED}/simple/versions/v1/artifacts/storageTemplate`
    );
  });

  test("sends the bearer token and honours custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(BLUEPRINT));
    const client = new OrchidClient({ fetch, accessToken: "token-value", headers: { "x-ms-client": "orchid" } });
    await client.blueprintsGet(BP);
    const call = firstCall(calls);
    expect(call.headers.get("Authorization")).toBe("Bearer token-value");
    expect(call.headers.get("x-ms-client")).toBe("orchid");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(BLUEPRINT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.blueprintsGet(BP)).resolves.toEqual(BLUEPRINT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.blueprintsGet(BP)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Blueprint/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    await expect(client.blueprintsGet({ managementGroupName: "", blueprintName: "b" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF sequences injected into header values", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(15);
    expect(keys).toContain("GET /providers/Microsoft.Blueprint/operations");
    expect(keys).toContain(`PUT ${BLUEPRINTS_TEMPLATE}/{blueprintName}/versions/{versionId}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("blueprints_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("blueprints_get", { managementGroupName: "mg" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("blueprints_get", BP);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("blueprints_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(BLUEPRINT_LIST)).fetch }));
    const ok = await server.callTool("blueprints_list", MG);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(BLUEPRINT_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });

  test("artifact and published tools reach the SDK with the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json(ARTIFACT, 201);
      if (call === 2) return json(ARTIFACT_LIST);
      return json(ARTIFACT);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("artifacts_create_or_update", { ...ART, body: ARTIFACT });
    expect(created.isError).toBeUndefined();
    const listed = await server.callTool("published_artifacts_list", VER);
    expect(listed.isError).toBeUndefined();
    const got = await server.callTool("published_artifacts_get", VART);
    expect(got.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "GET"]);
  });

  test("blueprints_delete handler serializes an empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "blueprints_delete");
    if (!tool) {
      throw new Error("blueprints_delete tool missing");
    }
    const result = await tool.handler(BP);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(firstCall(calls).method).toBe("DELETE");
  });
});
