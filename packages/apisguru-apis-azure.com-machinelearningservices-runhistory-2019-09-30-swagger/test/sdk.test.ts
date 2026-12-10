import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ARTIFACT,
  ARTIFACT_CONTENT,
  ARTIFACT_LIST,
  ARTIFACT_PATH,
  EXPERIMENT,
  EXPERIMENT_ID,
  EXPERIMENT_PARAMS,
  EXPERIMENT_PATH,
  METRIC_ID,
  RESOURCE_GROUP,
  RUN,
  RUN_DETAILS,
  RUN_ID,
  RUN_LIST,
  RUN_METRIC,
  RUN_METRIC_LIST,
  RUN_PARAMS,
  RUN_PATH,
  SAS_URI,
  SUBSCRIPTION_PARAMS,
  SUB_ID,
  WORKSPACE,
  WORKSPACE_PATH,
} from "./fixtures";

const WORKSPACE_TEMPLATE =
  "/history/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const EXPERIMENT_TEMPLATE = `${WORKSPACE_TEMPLATE}/experiments/{experimentName}`;
const RUN_TEMPLATE = `${EXPERIMENT_TEMPLATE}/runs/{runId}`;

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(26);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(26);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`GET ${EXPERIMENT_TEMPLATE}`);
    expect(keys).toContain(`POST ${EXPERIMENT_TEMPLATE}/runs:query`);
    expect(keys).toContain(`POST ${WORKSPACE_TEMPLATE}/experiments:query`);
    expect(keys).toContain(`DELETE ${RUN_TEMPLATE}/tags`);
    expect(keys).toContain(`GET ${RUN_TEMPLATE}/artifacts/prefix/contentinfo`);
  });
});

describe("OrchidClient", () => {
  test("experimentsGet builds the workspace/experiment path with bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPERIMENT));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.experimentsGet(EXPERIMENT_PARAMS);
    expect(result.name).toBe("test-experiment");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://azure.local");
    expect(calls[0]?.url.pathname).toBe(EXPERIMENT_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("experimentsUpdate sends a PATCH JSON body to the experiment id path", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPERIMENT));
    const client = new OrchidClient({ fetch });
    const updated = await client.experimentsUpdate(
      { ...SUBSCRIPTION_PARAMS, experimentId: EXPERIMENT_ID },
      { archive: true, tags: { team: "orchid" } }
    );
    expect(updated.experimentId).toBe(EXPERIMENT_ID);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(`${WORKSPACE_PATH}/experimentids/${EXPERIMENT_ID}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ archive: true, tags: { team: "orchid" } });
  });

  test("experimentsDeleteTags issues a DELETE with the tag command body", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPERIMENT));
    const client = new OrchidClient({ fetch });
    await client.experimentsDeleteTags(
      { ...SUBSCRIPTION_PARAMS, experimentId: EXPERIMENT_ID },
      { tags: ["team", "env"] }
    );
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(`${WORKSPACE_PATH}/experimentids/${EXPERIMENT_ID}/tags`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: ["team", "env"] });
  });

  test("runsGet and runsPatch hit the run path with the expected verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH" ? json(RUN, 202) : json(RUN)
    );
    const client = new OrchidClient({ fetch });
    const run = await client.runsGet(RUN_PARAMS);
    expect(run.runId).toBe(RUN_ID);
    await client.runsPatch(RUN_PARAMS, { status: "Running", tags: { env: "test" } });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH"]);
    expect(calls.every((call) => call.url.pathname === RUN_PATH)).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ status: "Running", tags: { env: "test" } });
  });

  test("artifact operations pass path and continuationToken query parameters", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/artifacturi")) return json(SAS_URI);
      if (url.pathname.endsWith("/contentinfo")) return json(ARTIFACT_CONTENT);
      return json(ARTIFACT_LIST);
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.runArtifactsListInPath(RUN_PARAMS, { path: "a/b", continuationToken: "tok" });
    expect(listed.value?.[0]?.container).toBe("container");
    const sas = await client.runArtifactsGetSasUri(RUN_PARAMS, { path: "a/b" });
    expect(sas).toBe(SAS_URI);
    const info = await client.runArtifactsGetContentInformation(RUN_PARAMS, { path: "a/b" });
    expect(info.contentUri).toBe(ARTIFACT_CONTENT.contentUri);
    expect(calls[0]?.url.pathname).toBe(`${ARTIFACT_PATH}/path`);
    expect(calls[0]?.url.searchParams.get("path")).toBe("a/b");
    expect(calls[0]?.url.searchParams.get("continuationToken")).toBe("tok");
    expect(calls[2]?.url.pathname).toBe(`${ARTIFACT_PATH}/contentinfo`);
  });

  test("runArtifactsListInContainer and runArtifactsGetById read container metadata", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/metadata") ? json(ARTIFACT) : json(ARTIFACT_LIST)));
    const client = new OrchidClient({ fetch });
    const list = await client.runArtifactsListInContainer(RUN_PARAMS, { continuationToken: "c1" });
    expect(list.value).toHaveLength(1);
    const artifact = await client.runArtifactsGetById(RUN_PARAMS, { path: "path/to/file.txt" });
    expect(artifact.artifactId).toBe(ARTIFACT.artifactId);
    expect(calls[0]?.url.pathname).toBe(ARTIFACT_PATH);
    expect(calls[1]?.url.pathname).toBe(`${ARTIFACT_PATH}/metadata`);
    expect(calls[1]?.url.searchParams.get("path")).toBe("path/to/file.txt");
  });

  test("runArtifactsBatchCreateEmptyArtifacts posts the artifact path list", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ artifacts: { "path/to/file.txt": ARTIFACT }, artifactContentInformation: {}, errors: {} })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.runArtifactsBatchCreateEmptyArtifacts(RUN_PARAMS, {
      paths: [{ path: "path/to/file.txt" }],
    });
    expect(result.artifacts?.["path/to/file.txt"]?.path).toBe("path/to/file.txt");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${ARTIFACT_PATH}/batch/metadata`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ paths: [{ path: "path/to/file.txt" }] });
  });

  test("runMetricsGetByQuery forwards merge strategy query options", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_METRIC_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.runMetricsGetByQuery(
      EXPERIMENT_PARAMS,
      { filter: "name eq 'accuracy'", top: 10 },
      { mergeStrategyType: "MergeToVector", mergeStrategyVersion: "2" }
    );
    expect(result.value?.[0]?.metricId).toBe(METRIC_ID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${EXPERIMENT_PATH}/metrics:query`);
    expect(calls[0]?.url.searchParams.get("MergeStrategyType")).toBe("MergeToVector");
    expect(calls[0]?.url.searchParams.get("MergeStrategySettings.Version")).toBe("2");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ filter: "name eq 'accuracy'", top: 10 });
  });

  test("runMetricsGet and runMetricsPost use the metric endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "POST" ? new Response(null, { status: 200 }) : json(RUN_METRIC)
    );
    const client = new OrchidClient({ fetch });
    const metric = await client.runMetricsGet({ ...EXPERIMENT_PARAMS, metricId: METRIC_ID });
    expect(metric.name).toBe("accuracy");
    const posted = await client.runMetricsPost(RUN_PARAMS, { name: "loss", numCells: 1 });
    expect(posted).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${EXPERIMENT_PATH}/metrics/${METRIC_ID}`);
    expect(calls[1]?.url.pathname).toBe(`${RUN_PATH}/metrics`);
  });

  test("runsGetChild expands array query parameters and boolean flags", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.runsGetChild(RUN_PARAMS, {
      filter: "status eq 'Completed'",
      orderBy: ["name", "runNumber desc"],
      sortOrder: "Desc",
      top: 5,
      count: true,
    });
    expect(result.continuationToken).toBe("next-token");
    expect(calls[0]?.url.pathname).toBe(`${RUN_PATH}/children`);
    expect(calls[0]?.url.searchParams.getAll("$orderby")).toEqual(["name", "runNumber desc"]);
    expect(calls[0]?.url.searchParams.get("$sortorder")).toBe("Desc");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$count")).toBe("true");
  });

  test("runsGetDetails, eventsPost and runsDeleteTags dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return json(RUN);
      if (init?.method === "POST") return new Response(null, { status: 200 });
      return url.pathname.endsWith("/details") ? json(RUN_DETAILS) : json(RUN);
    });
    const client = new OrchidClient({ fetch });
    const details = await client.runsGetDetails(RUN_PARAMS);
    expect(details.warnings?.[0]?.source).toBe("sdk");
    await client.eventsPost(RUN_PARAMS, { name: "event", data: { step: 1 } });
    const tagged = await client.runsDeleteTags(RUN_PARAMS, ["env"]);
    expect(tagged.runId).toBe(RUN_ID);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${RUN_PATH}/details`,
      `POST ${RUN_PATH}/events`,
      `DELETE ${RUN_PATH}/tags`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "[]")).toEqual(["env"]);
  });

  test("batch operations post run and event payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/batch/events") ? json({ errors: [] }) : json({ runs: { [RUN_ID]: RUN }, errors: {} })
    );
    const client = new OrchidClient({ fetch });
    const events = await client.eventsBatchPost(EXPERIMENT_PARAMS, { events: [{ name: "start" }] });
    expect(events.errors).toEqual([]);
    const runs = await client.runsBatchAddOrModify(EXPERIMENT_PARAMS, { runs: [{ runId: RUN_ID }] });
    expect(runs.runs?.[RUN_ID]?.status).toBe("Completed");
    expect(calls[0]?.url.pathname).toBe(`${EXPERIMENT_PATH}/batch/events`);
    expect(calls[1]?.url.pathname).toBe(`${EXPERIMENT_PATH}/batch/runs`);
    expect(calls[1]?.method).toBe("PATCH");
  });

  test("experimentsGetByQuery posts to the workspace experiments query path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [EXPERIMENT] }));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.experimentsGetByQuery(
      { resourceGroupName: RESOURCE_GROUP, workspaceName: WORKSPACE },
      { top: 1 }
    );
    expect(result.value?.[0]?.experimentId).toBe(EXPERIMENT_ID);
    expect(calls[0]?.url.pathname).toBe(`${WORKSPACE_PATH}/experiments:query`);
    expect(calls[0]?.url.pathname.startsWith(`/history/v1.0/subscriptions/${SUB_ID}/`)).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(RUN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.runsGet(RUN_PARAMS)).resolves.toEqual(RUN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "TransientError" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.experimentsGet(EXPERIMENT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "TransientError" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.runsGet(RUN_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.experimentsGet(EXPERIMENT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/history/{runId}", { runId: "../secret" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/history/{runId}", { runId: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/history/{runId}", { runId: "" })).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/experiments")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.experimentsGet(EXPERIMENT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.experimentsGet(EXPERIMENT_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation with a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("experiments_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPERIMENT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "experiments_get");
    if (!tool) {
      throw new Error("experiments_get tool missing");
    }
    const result = await tool.handler({ ...EXPERIMENT_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(EXPERIMENT));
    expect(calls[0]?.url.pathname).toBe(EXPERIMENT_PATH);
  });

  test("runs_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("runs_get", { ...RUN_PARAMS, runId: "bad run id" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("runs_get", { ...RUN_PARAMS });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("metric and query tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":query") ? json(RUN_METRIC_LIST) : json(RUN_METRIC)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const metric = await server.callTool("run_metrics_get", { ...EXPERIMENT_PARAMS, metricId: METRIC_ID });
    expect(metric.isError).toBeUndefined();
    const queried = await server.callTool("run_metrics_get_by_query", {
      ...EXPERIMENT_PARAMS,
      body: { top: 5 },
      MergeStrategyType: "None",
    });
    expect(queried.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${EXPERIMENT_PATH}/metrics/${METRIC_ID}`,
      `${EXPERIMENT_PATH}/metrics:query`,
    ]);
    expect(calls[1]?.url.searchParams.get("MergeStrategyType")).toBe("None");
  });

  test("post tools return a null text payload on success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const posted = await server.callTool("run_metrics_post", {
      ...RUN_PARAMS,
      body: { name: "loss", numCells: 1 },
    });
    expect(posted.isError).toBeUndefined();
    expect(posted.content[0]?.text).toBe("null");
    const event = await server.callTool("events_post", { ...RUN_PARAMS, body: { name: "event" } });
    expect(event.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([`${RUN_PATH}/metrics`, `${RUN_PATH}/events`]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
