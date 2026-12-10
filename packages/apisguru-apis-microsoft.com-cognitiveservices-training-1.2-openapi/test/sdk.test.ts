import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TrainingClient,
  createClient,
  type ImageCreateSummary,
  type Iteration,
  type Project,
  type Tag,
  type TagList,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

const PROJECT: Project = {
  Id: "bc3f7dad-5544-468c-8573-3ef04d55463e",
  Name: "My New Project",
  Description: "A test project",
  Settings: { DomainId: "ee85a74c-405e-4adc-bb47-ffa8ca0c9f31" },
};

const ITERATION: Iteration = {
  Id: "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758",
  Name: "Iteration 2",
  ProjectId: PROJECT.Id,
  Status: "Completed",
  IsDefault: false,
  Exportable: false,
};

const TAG: Tag = {
  Id: "9e27bc1b-7ae7-4e3b-a4e5-36153479dc01",
  Name: "Tag1",
  Description: "Description of Tag1",
  ImageCount: 0,
};

const TAG_LIST: TagList = { Tags: [TAG], TotalTaggedImages: 0, TotalUntaggedImages: 0 };

const SUMMARY: ImageCreateSummary = { Images: [], IsBatchSuccessful: true };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function noContent(): Response {
  return new Response(null, { status: 204 });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(34);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(34);
    expect(keys).toContain("GET /account");
    expect(keys).toContain("POST /projects/{projectId}/images");
    expect(keys).toContain("PATCH /projects/{projectId}/tags/{tagId}");
    expect(keys).toContain("POST /projects/{projectId}/train");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("train_project")?.path).toBe("/projects/{projectId}/train");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("TrainingClient", () => {
  test("defaults to the Custom Vision training base url and sends the Training-Key header", async () => {
    const mock = makeFetch([jsonResponse(PROJECT)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const project = await client.getProject(PROJECT.Id ?? "");

    expect(project.Name).toBe("My New Project");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://southcentralus.api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/customvision/v1.2/Training/projects/bc3f7dad-5544-468c-8573-3ef04d55463e");
    expect(call?.headers.get("Training-Key")).toBe("secret-key");
    expect(DEFAULT_BASE_URL).toContain("/customvision/v1.2/Training");
  });

  test("serializes query parameters for project creation", async () => {
    const mock = makeFetch([jsonResponse(PROJECT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const project = await client.createProject({ name: "My New Project", description: "A test project" });

    expect(project.Id).toBe(PROJECT.Id);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/projects");
    expect(url.searchParams.get("name")).toBe("My New Project");
    expect(url.searchParams.get("description")).toBe("A test project");
    expect(url.searchParams.has("domainId")).toBe(false);
  });

  test("joins array query parameters with commas for delete operations", async () => {
    const mock = makeFetch([noContent()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.deleteImages({ projectId: PROJECT.Id ?? "", imageIds: ["a", "b"] });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("imageIds")).toBe("a,b");
  });

  test("sends JSON bodies for batch uploads", async () => {
    const mock = makeFetch([jsonResponse(SUMMARY)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const summary = await client.createImagesFromUrls(PROJECT.Id ?? "", {
      TagIds: [TAG.Id ?? ""],
      Images: [{ Url: "https://example.test/cat.jpg" }],
    });

    expect(summary.IsBatchSuccessful).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    const body = JSON.parse(String(call?.body)) as { Images?: { Url?: string }[] };
    expect(body.Images?.[0]?.Url).toBe("https://example.test/cat.jpg");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(TAG_LIST)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1 });
    const tags = await client.getTags(PROJECT.Id ?? "");

    expect(tags.Tags?.[0]?.Name).toBe("Tag1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(ITERATION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1, maxRetries: 2 });
    const iteration = await client.trainProject(PROJECT.Id ?? "");

    expect(iteration.Status).toBe("Completed");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1 });

    await expect(client.getProject("missing")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });

    await expect(client.getDomains()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });

    await expect(client.getDomains()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("encodes path parameters and forwards paging query options", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = new TrainingClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const images = await client.getTaggedImages({
      projectId: PROJECT.Id ?? "",
      tagIds: ["t1", "t2"],
      orderBy: "Oldest",
      take: 10,
      skip: 5,
    });

    expect(images.length).toBe(0);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/projects/bc3f7dad-5544-468c-8573-3ef04d55463e/images/tagged");
    expect(url.searchParams.get("tagIds")).toBe("t1,t2");
    expect(url.searchParams.get("orderBy")).toBe("Oldest");
    expect(url.searchParams.get("take")).toBe("10");
    expect(url.searchParams.get("skip")).toBe("5");
  });

  test("rejects an unsupported base url protocol", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getDomains()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("get_projects handler calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse([PROJECT])]);
    const tool = createMcpTools({ fetch: mock.fetch, baseUrl: "https://example.test" }).find(
      (entry) => entry.name === "get_projects"
    );
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);

    const result = (await tool?.handler({})) as Project[];
    expect(result[0]?.Name).toBe("My New Project");
    expect(mock.calls.length).toBe(1);
  });

  test("create_tag handler validates input and forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse(TAG)]);
    const tools = createMcpTools({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const tool = tools.find((entry) => entry.name === "create_tag");
    expect(tool).toBeDefined();

    const tag = (await tool?.handler({ projectId: PROJECT.Id, name: "Tag1" })) as Tag;
    expect(tag.Name).toBe("Tag1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("name")).toBe("Tag1");
  });

  test("create_tag schema rejects an empty name", () => {
    const tool = findTool("create_tag");
    expect(tool?.inputSchema.safeParse({ projectId: PROJECT.Id, name: "" }).success).toBe(false);
  });

  test("create_tag schema rejects unknown properties", () => {
    const tool = findTool("create_tag");
    expect(tool?.inputSchema.safeParse({ projectId: PROJECT.Id, name: "Tag1", unexpected: true }).success).toBe(false);
  });

  test("quick_test_image handler converts base64 image data into a multipart request", async () => {
    const mock = makeFetch([
      jsonResponse({ Id: "951098b2-9b69-427b-bddb-d5cb618874e3", Project: PROJECT.Id, Predictions: [] }),
    ]);
    const tool = createMcpTools({ fetch: mock.fetch, baseUrl: "https://example.test" }).find(
      (entry) => entry.name === "quick_test_image"
    );
    const result = (await tool?.handler({ projectId: PROJECT.Id, imageData: "aGVsbG8=" })) as { Id?: string };

    expect(result.Id).toBe("951098b2-9b69-427b-bddb-d5cb618874e3");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body instanceof FormData).toBe(true);
    const form = call?.body as FormData;
    expect(form.get("imageData") instanceof Blob).toBe(true);
  });
});
