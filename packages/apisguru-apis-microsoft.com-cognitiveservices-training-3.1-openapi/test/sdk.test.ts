import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TrainingClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const projectId = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const iterationId = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";
const tagId = "9e27bc1b-7ae7-4e3b-a4e5-36153479dc01";

const sampleProject = {
  id: projectId,
  name: "My New Project",
  description: "A test project",
  settings: { domainId: "ee85a74c-405e-4adc-bb47-ffa8ca0c9f31" },
  created: "2017-12-18T05:43:18Z",
  lastModified: "2017-12-18T05:43:18Z",
  thumbnailUri: "",
};

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /domains");
    expect(keys).toContain("POST /projects/{projectId}/images");
    expect(keys).toContain("DELETE /projects/{projectId}/iterations/{iterationId}/publish");
    expect(keys).toContain("POST /projects/{projectId}/train");
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(46);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TrainingClient", () => {
  test("getProjects hits /projects and sends the Training-Key header", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleProject]));
    const client = new TrainingClient({ fetch, apiKey: "secret-key" });
    const projects = await client.getProjects();
    expect(projects).toHaveLength(1);
    expect(projects[0]?.name).toBe("My New Project");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.1/training/projects"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Training-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createProject serialises the query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProject));
    const client = createClient({ fetch });
    const project = await client.createProject({
      name: "My New Project",
      description: "A test project",
      classificationType: "Multiclass",
      targetExportPlatforms: ["ONNX", "CoreML"],
    });
    expect(project.id).toBe(projectId);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("name")).toBe("My New Project");
    expect(url.searchParams.get("classificationType")).toBe("Multiclass");
    expect(url.searchParams.get("targetExportPlatforms")).toBe("ONNX,CoreML");
    expect(calls[0]?.method).toBe("POST");
  });

  test("updateProject sends a JSON body and encodes the project id", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProject));
    const client = new TrainingClient({ fetch });
    await client.updateProject(projectId, { ...sampleProject, name: "Renamed" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/projects/${projectId}`)).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe("Renamed");
  });

  test("tagged image listing forwards paging and array query values", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new TrainingClient({ fetch });
    const images = await client.getTaggedImages(projectId, {
      iterationId,
      tagIds: [tagId],
      orderBy: "Oldest",
      take: 10,
      skip: 5,
    });
    expect(images).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/projects/${projectId}/images/tagged`)).toBe(true);
    expect(url.searchParams.get("iterationId")).toBe(iterationId);
    expect(url.searchParams.get("tagIds")).toBe(tagId);
    expect(url.searchParams.get("orderBy")).toBe("Oldest");
    expect(url.searchParams.get("take")).toBe("10");
    expect(url.searchParams.get("skip")).toBe("5");
  });

  test("deleteImages sends repeated delete flags and image ids", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new TrainingClient({ fetch });
    await client.deleteImages(projectId, { imageIds: [tagId], allIterations: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("imageIds")).toBe(tagId);
    expect(url.searchParams.get("allIterations")).toBe("true");
    expect(url.searchParams.has("allImages")).toBe(false);
  });

  test("createImagesFromData wraps binary data in multipart form data", async () => {
    let received: FormData | undefined;
    const fetchImpl: FetchLike = async (_input, init) => {
      if (init?.body instanceof FormData) {
        received = init.body;
      }
      return json({ isBatchSuccessful: true, images: [] });
    };
    const client = new TrainingClient({ fetch: fetchImpl });
    const summary = await client.createImagesFromData(projectId, new Blob([new Uint8Array([1, 2, 3])]), {
      tagIds: [tagId],
    });
    expect(summary.isBatchSuccessful).toBe(true);
    expect(received?.has("imageData")).toBe(true);
  });

  test("publishIteration returns the boolean payload", async () => {
    const { fetch, calls } = mockFetch(() => json(true));
    const client = new TrainingClient({ fetch });
    const published = await client.publishIteration(projectId, iterationId, {
      publishName: "Model1",
      predictionId: "/subscriptions/x",
    });
    expect(published).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/iterations/${iterationId}/publish`)).toBe(true);
    expect(url.searchParams.get("publishName")).toBe("Model1");
    expect(url.searchParams.get("predictionId")).toBe("/subscriptions/x");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new TrainingClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getProject("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getProject("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/projects/{projectId}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the base path", () => {
    expect(() => new TrainingClient({ baseUrl: "ftp://example.test" }).buildUrl("/domains")).toThrow(
      "Unsupported protocol"
    );
    const client = new TrainingClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/domains").toString()).toBe("https://example.test/api/domains");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new TrainingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProjects()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ErrorUnknown", message: "down" }, 503));
    const client = new TrainingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProjects().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ErrorUnknown", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFoundProject" }, 404));
    const client = new TrainingClient({ fetch, maxRetries: 3 });
    await expect(client.getProject(projectId)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TrainingClient({ fetch, maxRetries: 0 });
    await expect(client.getProjects()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new TrainingClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getProjects({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new TrainingClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getProjects()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_projects handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([sampleProject]));
    const tools = createMcpTools(new TrainingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_projects");
    if (!tool) {
      throw new Error("get_projects tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
  });

  test("get_iteration validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFoundIteration" }, 401));
    const server = createMcpServer(new TrainingClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_iteration", { projectId });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_iteration", {
      projectId,
      iterationId: "../secret",
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("get_iteration", { projectId, iterationId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_tag handler returns a deletion receipt and hits the tag path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const result = await server.callTool("delete_tag", { projectId, tagId });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ deleted: tagId }));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/projects/${projectId}/tags/${tagId}`)).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TrainingClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi");
  });
});
