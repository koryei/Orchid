import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TrainingApiClient,
  TrainingApiError,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.1/Training";
const PROJECT_ID = "64b822c5-8082-4b36-a426-27225f4aa18c";

describe("TrainingApiClient", () => {
  test("defaults to the documented v2.1 base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/projects")).toBe(`${BASE}/projects`);
  });

  test("sends the Training-Key header and parses a project list", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: PROJECT_ID, name: "My New Project" }]));
    const client = new TrainingApiClient({ fetch, trainingKey: "test-key" });

    const projects = await client.getProjects();

    expect(projects).toHaveLength(1);
    expect(projects[0]?.name).toBe("My New Project");
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/projects`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("Training-Key")).toBe("test-key");
  });

  test("createProject forwards query parameters and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: PROJECT_ID, name: "Dogs" }));
    const client = new TrainingApiClient({ fetch });

    const project = await client.createProject({
      name: "Dogs",
      description: "A test project",
      classificationType: "Multiclass",
    });

    expect(project.id).toBe(PROJECT_ID);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/customvision/v2.1/Training/projects");
    expect(url.searchParams.get("name")).toBe("Dogs");
    expect(url.searchParams.get("description")).toBe("A test project");
    expect(url.searchParams.get("classificationType")).toBe("Multiclass");
    expect(call.body).toBeUndefined();
  });

  test("path parameters are substituted", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "d1", name: "General" }));
    const client = new TrainingApiClient({ fetch });

    const domain = await client.getDomain({ domainId: "b30a91ae-e3c1-4f73-a81e-c270bff27c39" });

    expect(domain.name).toBe("General");
    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/domains/b30a91ae-e3c1-4f73-a81e-c270bff27c39`
    );
  });

  test("array query parameters are comma joined", async () => {
    const { fetch, calls } = mockFetch(() => json(2));
    const client = new TrainingApiClient({ fetch });

    const count = await client.getTaggedImageCount({
      projectId: PROJECT_ID,
      tagIds: ["t1", "t2"],
    });

    expect(count).toBe(2);
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.searchParams.get("tagIds")).toBe("t1,t2");
  });

  test("PATCH sends the JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "tag1", name: "Better Tag Name" }));
    const client = new TrainingApiClient({ fetch });

    const tag = await client.updateTag({
      projectId: PROJECT_ID,
      tagId: "tag1",
      tag: { name: "Better Tag Name", description: "Better description" },
    });

    expect(tag.name).toBe("Better Tag Name");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(String(call.body)) as JsonObject;
    expect(sent.name).toBe("Better Tag Name");
    expect(new URL(call.url).pathname.endsWith(`/tags/tag1`)).toBe(true);
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new TrainingApiClient({ fetch });

    const result = await client.deleteTag({ projectId: PROJECT_ID, tagId: "tag1" });

    expect(result).toBeUndefined();
    expect((calls[0] as RecordedCall).method).toBe("DELETE");
  });

  test("createImagesFromData posts multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ isBatchSuccessful: true, images: [] }));
    const client = new TrainingApiClient({ fetch });

    const summary = await client.createImagesFromData({
      projectId: PROJECT_ID,
      tagIds: ["tag1"],
      imageData: "aGVsbG8=",
    });

    expect(summary.isBatchSuccessful).toBe(true);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.body).toBeInstanceOf(FormData);
    const form = call.body as FormData;
    expect(form.get("imageData")).toBeInstanceOf(Blob);
    expect(new URL(call.url).searchParams.get("tagIds")).toBe("tag1");
  });

  test("quickTestImage accepts a Blob payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "p1", predictions: [] }));
    const client = new TrainingApiClient({ fetch });

    const prediction = await client.quickTestImage({
      projectId: PROJECT_ID,
      imageData: new Blob(["bytes"]),
    });

    expect(prediction.id).toBe("p1");
    const form = (calls[0] as RecordedCall).body as FormData;
    expect(form.get("imageData")).toBeInstanceOf(Blob);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      return json({ id: "it1", status: "Training" });
    });
    const client = new TrainingApiClient({ fetch, maxRetries: 2 });

    const iteration = await client.trainProject({ projectId: PROJECT_ID });

    expect(iteration.status).toBe("Training");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 before retrying", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json([]);
    });
    const client = new TrainingApiClient({ fetch, maxRetries: 1 });

    const domains = await client.getDomains();

    expect(domains).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws TrainingApiError with body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "BadRequest", message: "invalid project id" }, 400)
    );
    const client = new TrainingApiClient({ fetch });

    let caught: unknown;
    try {
      await client.getProject({ projectId: "bad" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TrainingApiError);
    const apiError = caught as TrainingApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("invalid project id");
    expect(apiError.message).toContain("GetProject");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 404", async () => {
    const { fetch, calls } = mockFetch(() => new Response("missing", { status: 404 }));
    const client = new TrainingApiClient({ fetch, maxRetries: 2 });

    await expect(client.getTag({ projectId: PROJECT_ID, tagId: "nope" })).rejects.toBeInstanceOf(
      TrainingApiError
    );
    expect(calls).toHaveLength(1);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TrainingApiClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getIterations({ projectId: PROJECT_ID })).rejects.toThrow();
  });

  test("path segments can never change the configured origin", () => {
    const client = new TrainingApiClient({ baseUrl: "https://example.test/api" });
    for (const hostile of ["//evil.test/steal", "/../../evil.test/x", "/\\evil.test/x"]) {
      expect(new URL(client.buildUrl(hostile)).origin).toBe("https://example.test");
    }
  });

  test("invoke dispatches by operation id and rejects unknown ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "t1", name: "Cats" }));
    const client = new TrainingApiClient({ fetch });

    const tag = (await client.invoke("CreateTag", { projectId: PROJECT_ID, name: "Cats" })) as JsonObject;
    expect(tag.name).toBe("Cats");
    expect(new URL((calls[0] as RecordedCall).url).searchParams.get("name")).toBe("Cats");
    expect(() => client.invoke("Nope", {})).toThrow(/Unknown operation/);
  });

  test("queryPredictions sends the token as the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [], token: { maxCount: 50 } }));
    const client = new TrainingApiClient({ fetch });

    const result = await client.queryPredictions({
      projectId: PROJECT_ID,
      token: { maxCount: 50, orderBy: "Suggested" },
    });

    expect(result.token?.maxCount).toBe(50);
    const call = calls[0] as RecordedCall;
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(call.body)) as JsonObject).toEqual({ maxCount: 50, orderBy: "Suggested" });
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 41 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(41);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(41);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("getDomain")).toBeDefined();
    expect(findTool("getDomain")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getDomain")?.inputSchema.safeParse({ domainId: "d1" }).success).toBe(true);
    expect(findTool("deleteImages")?.inputSchema.safeParse({ projectId: PROJECT_ID }).success).toBe(
      false
    );
    expect(findTool("createTag")?.inputSchema.safeParse({ projectId: PROJECT_ID }).success).toBe(
      false
    );
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("schemas enforce bounds on paging and enum parameters", () => {
    const schema = findTool("getTaggedImages")?.inputSchema;
    expect(schema?.safeParse({ projectId: PROJECT_ID }).success).toBe(true);
    expect(schema?.safeParse({ projectId: PROJECT_ID, take: 0 }).success).toBe(false);
    expect(schema?.safeParse({ projectId: PROJECT_ID, take: 257 }).success).toBe(false);
    expect(schema?.safeParse({ projectId: PROJECT_ID, orderBy: "Suggested" }).success).toBe(false);
    expect(
      findTool("exportIteration")?.inputSchema.safeParse({ projectId: PROJECT_ID, iterationId: "i1" })
        .success
    ).toBe(false);
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: PROJECT_ID, name: "Dogs" }));
    const client = new TrainingApiClient({ fetch });

    const res = await callTool("getProject", { projectId: PROJECT_ID }, client);

    expect((res as JsonObject).name).toBe("Dogs");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/projects/${PROJECT_ID}`);
    expect((calls[0] as RecordedCall).method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TrainingApiClient({ fetch });

    await expect(callTool("deleteTag", { projectId: PROJECT_ID }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
