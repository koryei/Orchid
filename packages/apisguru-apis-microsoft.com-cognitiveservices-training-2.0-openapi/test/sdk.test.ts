import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TrainingClient,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: BodyInit | null | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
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

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const ITERATION_ID = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";
const TAG_ID = "9e27bc1b-7ae7-4e3b-a4e5-36153479dc01";
const IMAGE_ID = "4d6eb844-42ee-42bc-bd6f-c32455ef07c9";
const DOMAIN_ID = "ee85a74c-405e-4adc-bb47-ffa8ca0c9f31";

describe("SDK endpoint manifest", () => {
  test("declares 41 unique operations covering every spec operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(41);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(41);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys.has("POST /{projectId}/images/{imageId}/regionproposals")).toBe(true);
    expect(keys.has("PATCH /projects/{projectId}/tags/{tagId}")).toBe(true);
  });
});

describe("TrainingClient", () => {
  test("lists domains and sends the Training-Key header", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([{ id: DOMAIN_ID, name: "General" }]) }]);
    const client = createClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch, apiKey: "secret-key" });
    const domains = await client.getDomains();
    expect(domains?.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("training-key")).toBe("secret-key");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/Training/domains");
  });

  test("creates a project with query parameters and parses the JSON body", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ id: PROJECT_ID, name: "My New Project", settings: { domainId: DOMAIN_ID } }) },
    ]);
    const client = new TrainingClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    const project = await client.createProject({ name: "My New Project", description: "A test project", domainId: DOMAIN_ID });
    expect(project?.id).toBe(PROJECT_ID);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Training/projects");
    expect(url.searchParams.get("name")).toBe("My New Project");
    expect(url.searchParams.get("description")).toBe("A test project");
    expect(url.searchParams.get("domainId")).toBe(DOMAIN_ID);
  });

  test("patches a project with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: PROJECT_ID, name: "New Project Name" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    const updated = await client.updateProject(PROJECT_ID, { name: "New Project Name" });
    expect(updated?.name).toBe("New Project Name");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "New Project Name" });
  });

  test("deletes images joining the id list into a single query parameter", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    const result = await client.deleteImages(PROJECT_ID, ["a", "b"]);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/Training/projects/${PROJECT_ID}/images`);
    expect(url.searchParams.get("imageIds")).toBe("a,b");
  });

  test("uploads images as multipart form data", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ isBatchSuccessful: true, images: [] }) }]);
    const client = createClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    const summary = await client.createImagesFromData(PROJECT_ID, new Uint8Array([1, 2, 3]), [TAG_ID]);
    expect(summary?.isBatchSuccessful).toBe(true);
    expect(calls[0]?.body instanceof FormData).toBe(true);
    expect((calls[0]?.body as FormData).has("imageData")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tagIds")).toBe(TAG_ID);
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: TAG_ID, name: "Tag1" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    await client.getTag(PROJECT_ID, "tag id");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/Training/projects/${PROJECT_ID}/tags/tag%20id`);
    expect(() => buildUrl("https://sandbox.customvision.test", "/projects/{projectId}", { projectId: "../admin" })).toThrow();
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "throttled", headers: { "retry-after": "0" } },
      { body: JSON.stringify(7) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch, baseDelayMs: 1 });
    const count = await client.getTaggedImageCount(PROJECT_ID);
    expect(count).toBe(7);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ message: "not found" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch, baseDelayMs: 1 });
    const failure = client.getProject("missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ apiKey: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://sandbox.customvision.test/Training",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getDomains()).rejects.toThrow();
  });

  test("exports an iteration with platform and flavor query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ platform: "TensorFlow", status: "Exporting" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    const exported = await client.exportIteration(PROJECT_ID, ITERATION_ID, "tensorflow", "Linux");
    expect(exported?.status).toBe("Exporting");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/Training/projects/${PROJECT_ID}/iterations/${ITERATION_ID}/export`);
    expect(url.searchParams.get("platform")).toBe("tensorflow");
    expect(url.searchParams.get("flavor")).toBe("Linux");
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: TAG_ID, name: "Tag1", imageCount: 0 }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    const result = await callTool(
      "customvision_getTag",
      { projectId: PROJECT_ID, tagId: TAG_ID },
      context
    );
    expect(result).toEqual({ id: TAG_ID, name: "Tag1", imageCount: 0 });
    expect(calls[0]?.url.endsWith(`/projects/${PROJECT_ID}/tags/${TAG_ID}`)).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://sandbox.customvision.test/Training",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("customvision_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("customvision_getProject", { projectId: "" }, context)).rejects.toThrow();
    await expect(callTool("customvision_getDomains", { extra: 1 }, context)).rejects.toThrow();
  });

  test("trains a project through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: ITERATION_ID, status: "Training" }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    const iteration = await callTool("customvision_trainProject", { projectId: PROJECT_ID }, context);
    expect((iteration as { status: string }).status).toBe("Training");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith(`/projects/${PROJECT_ID}/train`)).toBe(true);
  });

  test("requests region proposals through the tool registry", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ projectId: PROJECT_ID, imageId: IMAGE_ID, proposals: [] }) },
    ]);
    const context = createToolContext({ baseUrl: "https://sandbox.customvision.test/Training", fetch });
    await callTool("customvision_getImageRegionProposals", { projectId: PROJECT_ID, imageId: IMAGE_ID }, context);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/Training/${PROJECT_ID}/images/${IMAGE_ID}/regionproposals`
    );
  });
});
