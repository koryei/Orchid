import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TrainingClient,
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
    const headers = new Headers(init?.headers);
    const rawBody = init?.body;
    let body: string | null = null;
    if (typeof rawBody === "string") {
      body = rawBody;
    } else if (rawBody instanceof FormData) {
      body = [...rawBody.keys()].join(",");
    }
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

const BASE_PATH = "/customvision/v2.2/Training";

/** Concrete values used for every path parameter, so paths can be normalised back. */
const PARAM_VALUES = new Set(["p1", "i1", "t1", "d1", "r1", "img1", "it1"]);

function normalizeActual(pathname: string): string {
  const relative = pathname.startsWith(BASE_PATH) ? pathname.slice(BASE_PATH.length) : pathname;
  return relative
    .split("/")
    .map((segment) => (PARAM_VALUES.has(segment) ? ":param" : segment))
    .join("/");
}

function normalizeSpec(path: string): string {
  return path.replace(/\{[^}]+\}/g, ":param");
}

const domain = { id: "b30a91ae-e3c1-4f73-a81e-c270bff27c39", name: "Retail", exportable: false };
const project = {
  id: "bc3f7dad-5544-468c-8573-3ef04d55463e",
  name: "My New Project",
  description: "A test project",
  settings: { domainId: "ee85a74c-405e-4adc-bb47-ffa8ca0c9f31" },
};
const iteration = {
  id: "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758",
  name: "Iteration 2",
  status: "Completed",
};
const tag = { id: "9e27bc1b-7ae7-4e3b-a4e5-36153479dc01", name: "Tag1", imageCount: 0 };
const imageBytes = new Uint8Array([137, 80, 78, 71]);

/** Every SDK method, invoked once with valid arguments. */
const SDK_CALLS: readonly (readonly [string, (client: TrainingClient) => Promise<unknown>])[] = [
  ["getDomains", (c) => c.getDomains()],
  ["getDomain", (c) => c.getDomain("d1")],
  ["getProjects", (c) => c.getProjects()],
  ["createProject", (c) => c.createProject("My New Project", { description: "d", domainId: "d1" })],
  ["deleteProject", (c) => c.deleteProject("p1")],
  ["getProject", (c) => c.getProject("p1")],
  ["updateProject", (c) => c.updateProject("p1", { name: "Renamed" })],
  ["deleteImages", (c) => c.deleteImages("p1", ["i1"])],
  ["createImagesFromData", (c) => c.createImagesFromData("p1", imageBytes, ["t1"])],
  ["createImagesFromFiles", (c) => c.createImagesFromFiles("p1", { images: [{ name: "a.jpg" }] })],
  ["getImagesByIds", (c) => c.getImagesByIds("p1", { imageIds: ["i1"], iterationId: "it1" })],
  ["createImagesFromPredictions", (c) => c.createImagesFromPredictions("p1", { images: [{ id: "i1" }] })],
  ["deleteImageRegions", (c) => c.deleteImageRegions("p1", ["r1"])],
  [
    "createImageRegions",
    (c) =>
      c.createImageRegions("p1", {
        regions: [{ imageId: "i1", tagId: "t1", left: 0, top: 0, width: 1, height: 1 }],
      }),
  ],
  ["getTaggedImages", (c) => c.getTaggedImages("p1", { tagIds: ["t1"], take: 50 })],
  ["getTaggedImageCount", (c) => c.getTaggedImageCount("p1", { iterationId: "it1" })],
  ["deleteImageTags", (c) => c.deleteImageTags("p1", ["i1"], ["t1"])],
  ["createImageTags", (c) => c.createImageTags("p1", { tags: [{ imageId: "i1", tagId: "t1" }] })],
  ["getUntaggedImages", (c) => c.getUntaggedImages("p1", { orderBy: "Newest" })],
  ["getUntaggedImageCount", (c) => c.getUntaggedImageCount("p1")],
  ["createImagesFromUrls", (c) => c.createImagesFromUrls("p1", { images: [{ url: "https://x.test/a.png" }] })],
  ["getIterations", (c) => c.getIterations("p1")],
  ["deleteIteration", (c) => c.deleteIteration("p1", "it1")],
  ["getIteration", (c) => c.getIteration("p1", "it1")],
  ["updateIteration", (c) => c.updateIteration("p1", "it1", { name: "Best" })],
  ["getExports", (c) => c.getExports("p1", "it1")],
  ["exportIteration", (c) => c.exportIteration("p1", "it1", "TensorFlow", "Linux")],
  ["getIterationPerformance", (c) => c.getIterationPerformance("p1", "it1", { threshold: 0.9 })],
  ["getImagePerformances", (c) => c.getImagePerformances("p1", "it1", { take: 10 })],
  ["getImagePerformanceCount", (c) => c.getImagePerformanceCount("p1", "it1", ["t1"])],
  ["deletePrediction", (c) => c.deletePrediction("p1", ["d1"])],
  ["queryPredictions", (c) => c.queryPredictions("p1", { maxCount: 10, orderBy: "Newest" })],
  ["quickTestImage", (c) => c.quickTestImage("p1", imageBytes, "it1")],
  ["quickTestImageUrl", (c) => c.quickTestImageUrl("p1", { url: "https://x.test/a.png" }, "it1")],
  ["getTags", (c) => c.getTags("p1")],
  ["createTag", (c) => c.createTag("p1", "Tag1", { description: "Description of Tag1" })],
  ["deleteTag", (c) => c.deleteTag("p1", "t1")],
  ["getTag", (c) => c.getTag("p1", "t1", { iterationId: "it1" })],
  ["updateTag", (c) => c.updateTag("p1", "t1", { name: "Better Tag Name" })],
  ["trainProject", (c) => c.trainProject("p1")],
  ["getImageRegionProposals", (c) => c.getImageRegionProposals("p1", "img1")],
];

/** A representative input for each MCP tool that carries a payload or path parameter. */
const MCP_SAMPLES: readonly (readonly [string, unknown])[] = [
  ["get_domains", {}],
  ["get_domain", { domainId: "d1" }],
  ["get_projects", {}],
  ["create_project", { name: "My New Project", classificationType: "Multiclass" }],
  ["delete_project", { projectId: "p1" }],
  ["get_project", { projectId: "p1" }],
  ["update_project", { projectId: "p1", project: { name: "Renamed" } }],
  ["delete_images", { projectId: "p1", imageIds: ["i1"] }],
  ["create_images_from_data", { projectId: "p1", imageData: "iVBORw==", tagIds: ["t1"] }],
  ["get_images_by_ids", { projectId: "p1", imageIds: ["i1"] }],
  ["create_image_regions", { projectId: "p1", batch: { regions: [] } }],
  ["get_tagged_images", { projectId: "p1", take: 10, orderBy: "Oldest" }],
  ["get_tagged_image_count", { projectId: "p1", tagIds: ["t1"] }],
  ["delete_image_tags", { projectId: "p1", imageIds: ["i1"], tagIds: ["t1"] }],
  ["create_image_tags", { projectId: "p1", batch: { tags: [{ imageId: "i1", tagId: "t1" }] } }],
  ["get_untagged_images", { projectId: "p1", skip: 0 }],
  ["get_untagged_image_count", { projectId: "p1" }],
  ["create_images_from_urls", { projectId: "p1", batch: { images: [{ url: "https://x.test/a.png" }] } }],
  ["get_iterations", { projectId: "p1" }],
  ["delete_iteration", { projectId: "p1", iterationId: "it1" }],
  ["get_iteration", { projectId: "p1", iterationId: "it1" }],
  ["update_iteration", { projectId: "p1", iterationId: "it1", iteration: { name: "Best" } }],
  ["get_exports", { projectId: "p1", iterationId: "it1" }],
  ["export_iteration", { projectId: "p1", iterationId: "it1", platform: "ONNX", flavor: "ONNX12" }],
  ["get_iteration_performance", { projectId: "p1", iterationId: "it1", threshold: 0.5 }],
  ["get_image_performances", { projectId: "p1", iterationId: "it1", take: 5 }],
  ["get_image_performance_count", { projectId: "p1", iterationId: "it1" }],
  ["delete_prediction", { projectId: "p1", ids: ["d1"] }],
  ["query_predictions", { projectId: "p1", token: { maxCount: 10, orderBy: "Suggested" } }],
  ["quick_test_image", { projectId: "p1", imageData: "iVBORw==" }],
  ["quick_test_image_url", { projectId: "p1", imageUrl: { url: "https://x.test/a.png" } }],
  ["get_tags", { projectId: "p1" }],
  ["create_tag", { projectId: "p1", name: "Tag1", type: "Negative" }],
  ["delete_tag", { projectId: "p1", tagId: "t1" }],
  ["get_tag", { projectId: "p1", tagId: "t1" }],
  ["update_tag", { projectId: "p1", tagId: "t1", tag: { name: "Better Tag Name" } }],
  ["train_project", { projectId: "p1" }],
  ["get_image_region_proposals", { projectId: "p1", imageId: "img1" }],
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(41);
    expect(new Set(keys).size).toBe(41);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => /^[A-Z]+$/.test(entry.method))).toBe(true);
  });

  test("every SDK method issues a request matching its declared endpoint", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/count") ? json(1) : json({})
    );
    const client = new TrainingClient({ fetch });
    for (const [label, invoke] of SDK_CALLS) {
      await invoke(client).catch((error: unknown) => {
        throw new Error(`SDK method ${label} failed: ${String(error)}`);
      });
    }
    expect(calls).toHaveLength(SDK_CALLS.length);
    const actual = calls.map((call) => `${call.method} ${normalizeActual(new URL(call.url).pathname)}`);
    const declared = SDK_ENDPOINTS.map((entry) => `${entry.method} ${normalizeSpec(entry.path)}`);
    expect(new Set(actual)).toEqual(new Set(declared));
  });
});

describe("TrainingClient", () => {
  test("sends the Training-Key header, Accept header and resolves domain paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/domains") ? json([domain]) : json(domain)
    );
    const client = new TrainingClient({ fetch, apiKey: "secret-key" });
    const domains = await client.getDomains();
    expect(domains[0]?.name).toBe("Retail");
    const single = await client.getDomain(String(domain.id));
    expect(single.id).toBe(domain.id);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${BASE_PATH}/domains`,
      `${BASE_PATH}/domains/${domain.id}`,
    ]);
    expect(calls[0]?.headers.get("Training-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.method).toBe("GET");
  });

  test("project CRUD uses the right verbs and serialises query and JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(project));
    const client = createClient({ fetch });
    await client.getProjects();
    await client.createProject("My New Project", {
      description: "A test project",
      domainId: project.settings.domainId,
      classificationType: "Multiclass",
    });
    await client.updateProject(project.id, { name: "Renamed" });
    await client.deleteProject(project.id);

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${BASE_PATH}/projects`,
      `POST ${BASE_PATH}/projects`,
      `PATCH ${BASE_PATH}/projects/${project.id}`,
      `DELETE ${BASE_PATH}/projects/${project.id}`,
    ]);
    const createUrl = new URL(calls[1]?.url ?? "");
    expect(createUrl.searchParams.get("name")).toBe("My New Project");
    expect(createUrl.searchParams.get("description")).toBe("A test project");
    expect(createUrl.searchParams.get("classificationType")).toBe("Multiclass");
    expect(calls[2]?.body).toBe(JSON.stringify({ name: "Renamed" }));
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("array query parameters are comma-joined (style form, explode false)", async () => {
    const { fetch, calls } = mockFetch(() => json(10));
    const client = new TrainingClient({ fetch });
    expect(await client.getTaggedImageCount("p1", { tagIds: ["a", "b"], iterationId: "it1" })).toBe(10);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("tagIds")).toBe("a,b");
    expect(url.searchParams.get("iterationId")).toBe("it1");
    expect(url.pathname).toBe(`${BASE_PATH}/projects/p1/images/tagged/count`);

    const empty = mockFetch(() => json(0));
    await new TrainingClient({ fetch: empty.fetch }).getUntaggedImageCount("p1");
    expect(new URL(empty.calls[0]?.url ?? "").search).toBe("");
  });

  test("image upload endpoints post multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ isBatchSuccessful: true, images: [] }));
    const client = new TrainingClient({ fetch });
    expect((await client.createImagesFromData("p1", imageBytes, ["t1"])).isBatchSuccessful).toBe(true);
    await client.quickTestImage("p1", new Blob([imageBytes]), "it1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("imageData");
    expect(calls[1]?.body).toBe("imageData");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    expect(new URL(calls[1]?.url ?? "").searchParams.get("iterationId")).toBe("it1");
  });

  test("iteration, export and performance methods resolve nested paths and query values", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/count")) return json(1);
      if (url.pathname.endsWith("/export")) return json({ platform: "TensorFlow", status: "Exporting" });
      return json({});
    });
    const client = new TrainingClient({ fetch });
    await client.getIterations("p1");
    await client.getExports("p1", "it1");
    const exported = await client.exportIteration("p1", "it1", "TensorFlow", "Linux");
    expect(exported.platform).toBe("TensorFlow");
    await client.getIterationPerformance("p1", "it1", { threshold: 0.9, overlapThreshold: 0.5 });
    await client.getImagePerformances("p1", "it1", { take: 10, orderBy: "Oldest" });
    expect(await client.getImagePerformanceCount("p1", "it1", ["t1"])).toBe(1);

    const perfUrl = new URL(calls[3]?.url ?? "");
    expect(perfUrl.searchParams.get("threshold")).toBe("0.9");
    expect(perfUrl.searchParams.get("overlapThreshold")).toBe("0.5");
    const imagesUrl = new URL(calls[4]?.url ?? "");
    expect(imagesUrl.searchParams.get("take")).toBe("10");
    expect(imagesUrl.searchParams.get("orderBy")).toBe("Oldest");
    expect(new URL(calls[5]?.url ?? "").searchParams.get("tagIds")).toBe("t1");
  });

  test("delete helpers put their id lists in the query string", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new TrainingClient({ fetch });
    await client.deleteImages("p1", ["i1", "i2"]);
    await client.deleteImageRegions("p1", ["r1"]);
    await client.deleteImageTags("p1", ["i1"], ["t1"]);
    await client.deletePrediction("p1", ["d1"]);
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE", "DELETE", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("imageIds")).toBe("i1,i2");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("regionIds")).toBe("r1");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("tagIds")).toBe("t1");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("ids")).toBe("d1");
  });

  test("region proposals use the un-prefixed project path", async () => {
    const { fetch, calls } = mockFetch(() => json({ proposals: [] }));
    const client = new TrainingClient({ fetch });
    await client.getImageRegionProposals("p1", "img1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/p1/images/img1/regionproposals`);
  });

  test("204 responses resolve to undefined without parsing a body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    await expect(new TrainingClient({ fetch }).deleteProject("p1")).resolves.toBeUndefined();
  });

  test("rejects path traversal and missing path parameters before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(project));
    const client = new TrainingClient({ fetch });
    await expect(client.getProject("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getProject("a/b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getProject("a%2Fb")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/projects/{projectId}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects unsupported protocols and normalises the base path", () => {
    expect(() => new TrainingClient({ baseUrl: "ftp://example.test" }).buildUrl("/domains")).toThrow(
      "Unsupported protocol"
    );
    const client = new TrainingClient({ baseUrl: "https://example.test/customvision/v2.2/Training/" });
    expect(client.buildUrl("/domains").toString()).toBe(
      "https://example.test/customvision/v2.2/Training/domains"
    );
    expect(new TrainingClient().baseUrl).toBe(
      "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.2/Training"
    );
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([domain])
    );
    const client = new TrainingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDomains()).resolves.toEqual([domain]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TrainingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProjects().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new TrainingClient({ fetch, maxRetries: 3 });
    const error = await client.getProjects().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ code: "Unauthorized" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new TrainingClient({ fetch, maxRetries: 0 }).getProjects()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards custom headers, honours caller aborts and rejects CRLF injection", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new TrainingClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getProjects({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new TrainingClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getProjects()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every sampled tool handler validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/count") ? json(1) : json({})
    );
    const tools = createMcpTools(new TrainingClient({ fetch }));
    for (const [name, input] of MCP_SAMPLES) {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`missing MCP tool: ${name}`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(MCP_SAMPLES.length);
    const actual = calls.map((call) => `${call.method} ${normalizeActual(new URL(call.url).pathname)}`);
    for (const key of actual) {
      expect(SDK_ENDPOINTS.map((e) => `${e.method} ${normalizeSpec(e.path)}`)).toContain(key);
    }
  });

  test("validates input, blocks traversal and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new TrainingClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_iteration", { projectId: "p1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_iteration", {
      projectId: "p1",
      iterationId: "../secret",
    });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_iteration", { projectId: "p1", iterationId: "it1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("payload tools forward validated data and reject unknown fields", async () => {
    const { fetch, calls } = mockFetch(() => json(tag));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const created = await server.callTool("create_tag", {
      projectId: "p1",
      name: "Tag1",
      description: "Description of Tag1",
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("Tag1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("name")).toBe("Tag1");
    expect(url.searchParams.get("description")).toBe("Description of Tag1");

    const extra = await server.callTool("create_tag", { projectId: "p1", name: "Tag1", evil: 1 });
    expect(extra.isError).toBe(true);
    const badEnum = await server.callTool("export_iteration", {
      projectId: "p1",
      iterationId: "it1",
      platform: "Bogus",
    });
    expect(badEnum.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TrainingClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi");
    expect(server.version).toBe("2.2");
  });
});
