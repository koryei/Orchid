import { describe, expect, test } from "bun:test";
import { OrchidClient } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/client";
import { ROUTES, buildBody, routing, templateParams } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/endpoints";
import { MCP_TOOLS } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/mcp";

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const ITERATION_ID = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(handler: () => Response): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler();
  }) as typeof globalThis.fetch;
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("endpoint table helpers", () => {
  test("template parameters are listed in declaration order", () => {
    expect(templateParams("/projects/{projectId}/iterations/{iterationId}")).toEqual(["projectId", "iterationId"]);
    expect(templateParams("/domains")).toEqual([]);
  });

  test("every route row has a method, a path and an operation id", () => {
    expect(ROUTES).toHaveLength(48);
    for (const route of ROUTES) {
      expect(route.method.length).toBeGreaterThan(0);
      expect(route.path.startsWith("/")).toBe(true);
      expect(route.operationId.length).toBeGreaterThan(0);
    }
  });

  test("GET and DELETE rows route every field to the query string", () => {
    expect(routing(18, ["iterationId", "tagIds", "take"])).toEqual({
      query: ["iterationId", "tagIds", "take"],
      form: [],
      body: [],
    });
    expect(routing(20, ["imageIds", "tagIds"]).query).toEqual(["imageIds", "tagIds"]);
  });

  test("multipart rows route the image payload to the form and tag ids to the query", () => {
    expect(routing(10, ["imageData", "tagIds"])).toEqual({ query: ["tagIds"], form: ["imageData"], body: [] });
    expect(routing(39, ["imageData", "iterationId", "store"])).toEqual({
      query: ["iterationId", "store"],
      form: ["imageData"],
      body: [],
    });
  });

  test("JSON rows keep their body fields out of the query string", () => {
    expect(routing(11, ["batch"])).toEqual({ query: [], form: [], body: ["batch"] });
    expect(routing(29, ["iteration"])).toEqual({ query: [], form: [], body: ["iteration"] });
  });

  test("train splits training parameters into the body and the rest into the query", () => {
    const plan = routing(47, ["trainingType", "forceTrain", "trainingParameters"]);
    expect(plan.query).toEqual(["trainingType", "forceTrain"]);
    expect(plan.body).toEqual(["trainingParameters"]);
  });

  test("wrapper fields become the body itself while plain fields stay keyed", () => {
    expect(buildBody(["batch"], { batch: { images: [] } })).toEqual({ images: [] });
    expect(buildBody(["name", "type"], { name: "tag", type: "Regular" })).toEqual({ name: "tag", type: "Regular" });
    expect(buildBody([], { name: "ignored" })).toBeUndefined();
  });
});

describe("invoke dispatch", () => {
  test("invoke sends path, query, form and body parts of a MCP style input", async () => {
    const server = mockFetch(() => json({ name: "iteration" }));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.invoke(29, { projectId: PROJECT_ID, iterationId: ITERATION_ID, iteration: { name: "it" } });
    const called = new URL(server.calls[0]?.url ?? "");
    expect(called.pathname).toBe(`/customvision/v3.2/training/projects/${PROJECT_ID}/iterations/${ITERATION_ID}`);
    expect(server.calls[0]?.method).toBe("PATCH");
    expect(server.calls[0]?.body).toBe(JSON.stringify({ name: "it" }));
  });

  test("invoke drops empty query values and keeps zero and false", async () => {
    const server = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.invoke(22, { projectId: PROJECT_ID, iterationId: "", take: 0, orderBy: "Oldest" });
    const called = new URL(server.calls[0]?.url ?? "");
    expect(called.searchParams.get("iterationId")).toBeNull();
    expect(called.searchParams.get("take")).toBe("0");
    expect(called.searchParams.get("orderBy")).toBe("Oldest");
  });

  test("invoke of a 204 delete row resolves undefined", async () => {
    const server = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.invoke(43, { projectId: PROJECT_ID, tagId: "tag-1" })).resolves.toBeUndefined();
    expect(server.calls[0]?.method).toBe("DELETE");
  });
});

describe("MCP catalogue behaviour", () => {
  test("tool names follow the snake_case operation id convention", () => {
    const names = MCP_TOOLS.map((entry) => entry.name);
    expect(names).toContain("get_domains");
    expect(names).toContain("query_suggested_images");
    expect(names).toContain("train_project");
    expect(new Set(names).size).toBe(48);
  });

  test("path parameters are required while optional fields stay optional", () => {
    const tagTool = MCP_TOOLS.find((entry) => entry.name === "get_tag");
    expect(tagTool?.inputSchema.safeParse({ projectId: PROJECT_ID, tagId: "t" }).success).toBe(true);
    expect(tagTool?.inputSchema.safeParse({ projectId: PROJECT_ID }).success).toBe(false);
    expect(tagTool?.inputSchema.safeParse({ projectId: "", tagId: "t" }).success).toBe(false);
  });

  test("every tool rejects unknown fields", () => {
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("nested token schemas validate real payloads", () => {
    const query = MCP_TOOLS.find((entry) => entry.name === "query_predictions");
    const parsed = query?.inputSchema.safeParse({ projectId: PROJECT_ID, token: { maxCount: 5, orderBy: "Newest" } });
    expect(parsed?.success).toBe(true);
    const rejected = query?.inputSchema.safeParse({ projectId: PROJECT_ID, token: { maxCount: -1 } });
    expect(rejected?.success).toBe(false);
  });
});
