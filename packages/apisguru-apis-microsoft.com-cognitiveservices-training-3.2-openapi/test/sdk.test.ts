import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const ITERATION_ID = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(48);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(48);
    expect(keys).toContain("GET /projects/{projectId}/tags");
    expect(keys).toContain("POST /projects/{projectId}/tagsandregions/suggestions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getProjects hits /projects and sends the Training-Key header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ name: "p1" }]));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const projects = await client.getProjects();
    expect(projects).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.2/training/projects"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Training-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createProject forwards optional query parameters as a form query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "My New Project" }));
    const client = createClient({ fetch });
    await client.createProject({
      name: "My New Project",
      description: "A test project",
      classificationType: "Multiclass",
      targetExportPlatforms: ["ONNX", "TensorFlow"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/customvision/v3.2/training/projects");
    expect(url.searchParams.get("name")).toBe("My New Project");
    expect(url.searchParams.get("description")).toBe("A test project");
    expect(url.searchParams.get("classificationType")).toBe("Multiclass");
    expect(url.searchParams.get("targetExportPlatforms")).toBe("ONNX,TensorFlow");
  });

  test("getTag encodes the path parameters of the project and tag ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Tag1" }));
    const client = new OrchidClient({ fetch });
    await client.getTag(PROJECT_ID, "9e27bc1b-7ae7-4e3b-a4e5-36153479dc01", { iterationId: ITERATION_ID });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/customvision/v3.2/training/projects/${PROJECT_ID}/tags/9e27bc1b-7ae7-4e3b-a4e5-36153479dc01`
    );
    expect(url.searchParams.get("iterationId")).toBe(ITERATION_ID);
  });

  test("updateProject sends a PATCH JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Renamed" }));
    const client = new OrchidClient({ fetch });
    await client.updateProject(PROJECT_ID, { name: "Renamed" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Renamed" }));
  });

  test("deleteProject resolves with undefined on a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteProject(PROJECT_ID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("deleteImages joins image id arrays with commas", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.deleteImages(PROJECT_ID, { imageIds: ["a", "b"], allIterations: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("imageIds")).toBe("a,b");
    expect(url.searchParams.get("allIterations")).toBe("true");
    expect(url.searchParams.get("allImages")).toBeNull();
  });

  test("createImagesFromData posts multipart form data with the image payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ isBatchSuccessful: true, images: [] }));
    const client = new OrchidClient({ fetch });
    const summary = await client.createImagesFromData(PROJECT_ID, {
      imageData: new Uint8Array([1, 2, 3]),
      tagIds: ["t1"],
    });
    expect(summary.isBatchSuccessful).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("tagIds")).toBe("t1");
  });

  test("publishIteration returns the decoded boolean payload", async () => {
    const { fetch, calls } = mockFetch(() => json(true));
    const client = new OrchidClient({ fetch });
    const published = await client.publishIteration(PROJECT_ID, ITERATION_ID, {
      publishName: "Model1",
      predictionId: "pred-1",
    });
    expect(published).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/customvision/v3.2/training/projects/${PROJECT_ID}/iterations/${ITERATION_ID}/publish`
    );
    expect(url.searchParams.get("publishName")).toBe("Model1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDomains()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ErrorUnknown" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTags(PROJECT_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ErrorUnknown" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFoundApimSubscription" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getProjects()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getDomains()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(client.getDomains()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts through the caller supplied signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDomains({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and foreign origins", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/domains")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/domains").toString()).toBe("https://example.test/api/domains");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(48);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(48);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_domains handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ name: "General", type: "Classification" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const found = tools.find((entry) => entry.name === "get_domains");
    if (!found) {
      throw new Error("get_domains tool missing");
    }
    const result = await found.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"name\":\"General\",\"type\":\"Classification\"}]");
  });

  test("create_project handler validates its input schema", async () => {
    const { fetch } = mockFetch(() => json({ name: "p" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_project", { description: "no name" });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("create_project", { name: "p" });
    expect(valid.isError).toBeUndefined();
  });

  test("train_project handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequestTrainingNotNeeded" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("train_project", { projectId: PROJECT_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(48);
    expect(MCP_SERVER.listTools()).toHaveLength(48);
  });
});
