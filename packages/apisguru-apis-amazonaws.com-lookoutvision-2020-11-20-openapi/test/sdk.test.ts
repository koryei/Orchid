import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LookoutVisionClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const modelArn = "arn:aws:lookoutvision:us-east-1:123456789012:model/edge-project/1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    expect(OPERATION_IDS).toHaveLength(22);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("POST /2020-11-20/projects/{projectName}/datasets");
    expect(keys).toContain("GET /2020-11-20/projects/{projectName}/models");
    expect(keys).toContain("PATCH /2020-11-20/projects/{projectName}/datasets/{datasetType}/entries");
    expect(keys).toContain(
      "POST /2020-11-20/projects/{projectName}/models/{modelVersion}/detect#Content-Type"
    );
    expect(keys).toContain("DELETE /2020-11-20/tags/{resourceArn}#tagKeys");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("LookoutVisionClient", () => {
  test("listProjects resolves the URL and parses the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Projects: [{ ProjectName: "edge-project", ProjectArn: "arn:project" }], NextToken: "n1" })
    );
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listProjects({ maxResults: 5 });
    expect(result.NextToken).toBe("n1");
    expect(result.Projects?.[0]?.ProjectName).toBe("edge-project");

    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://lookoutvision.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/2020-11-20/projects");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createProject posts the body and forwards the idempotency token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ProjectMetadata: { ProjectName: "edge-project", ProjectArn: "arn:project" } })
    );
    const client = new LookoutVisionClient({ fetch });
    const result = await client.createProject(
      { ProjectName: "edge-project" },
      { clientToken: "token-1" }
    );
    expect(result.ProjectMetadata?.ProjectName).toBe("edge-project");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Amzn-Client-Token")).toBe("token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ProjectName: "edge-project" });
  });

  test("describeDataset expands both path parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DatasetDescription: { ProjectName: "edge-project", DatasetType: "train" } })
    );
    const client = new LookoutVisionClient({ fetch });
    const result = await client.describeDataset({ projectName: "edge-project", datasetType: "train" });
    expect(result.DatasetDescription?.DatasetType).toBe("train");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/2020-11-20/projects/edge-project/datasets/train");
    expect(calls[0]?.method).toBe("GET");
  });

  test("detectAnomalies sends the Content-Type header with the image body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DetectAnomalyResult: { IsAnomalous: true, Confidence: 0.92 } })
    );
    const client = new LookoutVisionClient({ fetch });
    const result = await client.detectAnomalies(
      { projectName: "edge-project", modelVersion: "1" },
      "image/png",
      { Body: "aGVsbG8=" }
    );
    expect(result.DetectAnomalyResult?.IsAnomalous).toBe(true);
    expect(result.DetectAnomalyResult?.Confidence).toBeCloseTo(0.92);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/2020-11-20/projects/edge-project/models/1/detect");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("image/png");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Body: "aGVsbG8=" });
  });

  test("listDatasetEntries forwards filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DatasetEntries: ['{"source-ref":"s3://a/b.png"}'], NextToken: "t2" })
    );
    const client = new LookoutVisionClient({ fetch });
    const result = await client.listDatasetEntries(
      { projectName: "edge-project", datasetType: "test" },
      { labeled: true, anomalyClass: "anomaly", maxResults: 25 }
    );
    expect(result.NextToken).toBe("t2");
    expect(result.DatasetEntries).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/2020-11-20/projects/edge-project/datasets/test/entries");
    expect(url.searchParams.get("labeled")).toBe("true");
    expect(url.searchParams.get("anomalyClass")).toBe("anomaly");
    expect(url.searchParams.get("maxResults")).toBe("25");
  });

  test("untagResource repeats tagKeys as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new LookoutVisionClient({ fetch });
    const result = await client.untagResource({ resourceArn: modelArn }, ["env", "team"]);
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe(`/2020-11-20/tags/${encodeURIComponent(modelArn)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("startModel posts inference units and returns the hosting status", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: "STARTING_HOSTING" }));
    const client = new LookoutVisionClient({ fetch });
    const result = await client.startModel(
      { projectName: "edge-project", modelVersion: "latest" },
      { MinInferenceUnits: 1, MaxInferenceUnits: 2 }
    );
    expect(result.Status).toBe("STARTING_HOSTING");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      MinInferenceUnits: 1,
      MaxInferenceUnits: 2,
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/2020-11-20/projects/edge-project/models/latest/start"
    );
  });

  test("deleteDataset resolves to an empty object on 202", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202, headers: { "X-Test": "1" } }));
    const client = new LookoutVisionClient({ fetch });
    await expect(
      client.deleteDataset({ projectName: "edge-project", datasetType: "train" })
    ).resolves.toEqual({});
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new LookoutVisionClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("/2020-11-20/projects/{projectName}", { projectName: "p" }, {
      nextToken: "m",
    });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/2020-11-20/projects/p");
    expect(url.searchParams.get("nextToken")).toBe("m");
    expect(() => new LookoutVisionClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new LookoutVisionClient({ fetch });
    await expect(client.describeProject({ projectName: "../../admin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.describeProject({ projectName: "a\\b" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/2020-11-20/projects/{projectName}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new LookoutVisionClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listProjects()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ Message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ Projects: [{ ProjectName: "edge-project" }] })
    );
    const client = new LookoutVisionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProjects()).resolves.toEqual({
      Projects: [{ ProjectName: "edge-project" }],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new LookoutVisionClient({ fetch, maxRetries: 3 });
    const error = await client.describeProject({ projectName: "missing" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new LookoutVisionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProjects().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LookoutVisionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listProjects({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(22);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ Projects: [{ ProjectName: "edge-project" }] })
        : json({ ProjectDescription: { ProjectName: "edge-project" } })
    );
    const tools = createMcpTools(new LookoutVisionClient({ fetch }));
    const listProjects = tools.find((entry) => entry.name === "list_projects");
    const describeProject = tools.find((entry) => entry.name === "describe_project");
    if (!listProjects || !describeProject) {
      throw new Error("MCP tools missing");
    }
    const listed = await listProjects.handler({ maxResults: 10 });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual({
      Projects: [{ ProjectName: "edge-project" }],
    });
    const described = await describeProject.handler({ projectName: "edge-project" });
    expect(described.isError).toBeUndefined();
    expect(JSON.parse(described.content[0]?.text ?? "{}")).toEqual({
      ProjectDescription: { ProjectName: "edge-project" },
    });
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("10");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/2020-11-20/projects/edge-project");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new LookoutVisionClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("delete_project", { projectName: "-bad" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("delete_project", { projectName: "edge-project" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("detect_anomalies tool wires the image payload and media type", async () => {
    const { fetch, calls } = mockFetch(() => json({ DetectAnomalyResult: { IsAnomalous: false } }));
    const server = createMcpServer(new LookoutVisionClient({ fetch }));
    const result = await server.callTool("detect_anomalies", {
      projectName: "edge-project",
      modelVersion: "3",
      "Content-Type": "image/jpeg",
      Body: "/9j/4AAQ",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      DetectAnomalyResult: { IsAnomalous: false },
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("image/jpeg");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Body: "/9j/4AAQ" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/2020-11-20/projects/edge-project/models/3/detect"
    );
  });

  test("untag_resource tool sends tagKeys as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new LookoutVisionClient({ fetch }));
    const result = await server.callTool("untag_resource", {
      resourceArn: modelArn,
      tagKeys: ["env", "team"],
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new LookoutVisionClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
    expect(MCP_TOOLS.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
