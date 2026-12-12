import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: unknown;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body: init?.body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("SDK operations not covered by the baseline suite", () => {
  test("image list refresh index and image id listing hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ IsUpdateSuccess: true }));
    const client = new OrchidClient({ fetch });
    const refreshed = await client.listManagementImageListsRefreshIndex({ listId: "7" });
    expect(refreshed.IsUpdateSuccess).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/contentmoderator/lists/v1.0/imagelists/7/RefreshIndex");
    await client.listManagementImageGetAllImageIds({ listId: "7" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("GET");
  });

  test("image add-image overloads carry tag and label", async () => {
    const { fetch, calls } = mockFetch(() => json({ ContentId: "c1" }));
    const client = new OrchidClient({ fetch });
    await client.listManagementImageAddImage({ listId: "3", tag: 2, label: "adult" });
    const raw = new URL(calls[0]?.url ?? "");
    expect(raw.searchParams.get("tag")).toBe("2");
    expect(raw.searchParams.get("label")).toBe("adult");
    await client.listManagementImageAddImageUrlInput({ listId: "3" }, { Value: "https://example.test/a.png" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("overload")).toBe("url");
    await client.listManagementImageDeleteImage({ listId: "3", ImageId: "9" });
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/contentmoderator/lists/v1.0/imagelists/3/images/9"
    );
  });

  test("term listing forwards pagination and refresh index forwards language", async () => {
    const { fetch, calls } = mockFetch(() => json({ Terms: [] }));
    const client = new OrchidClient({ fetch });
    await client.listManagementTermGetAllTerms({ listId: "1", language: "eng", offset: 5, limit: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("limit")).toBe("10");
    await client.listManagementTermListsRefreshIndex({ listId: "1", language: "eng" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("language")).toBe("eng");
  });

  test("match and find faces overloads post the url body", async () => {
    const { fetch, calls } = mockFetch(() => json({ IsMatch: false }));
    const client = new OrchidClient({ fetch });
    await client.imageModerationMatchUrlInput({ Value: "https://example.test/b.png" }, { enhanced: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/contentmoderator/moderate/v1.0/ProcessImage/Match");
    expect(url.searchParams.get("overload")).toBe("url");
    expect(url.searchParams.get("enhanced")).toBe("true");
    await client.imageModerationFindFaces({ listId: "2" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("listId")).toBe("2");
  });

  test("reviews create job sends the query parameters and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "j1" }));
    const client = new OrchidClient({ fetch });
    const job = await client.reviewsCreateJob(
      { teamName: "team", ContentType: "Text", ContentId: "c1", WorkflowName: "default" },
      { ContentValue: "hello" }
    );
    expect(job.JobId).toBe("j1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/contentmoderator/review/v1.0/teams/team/jobs");
    expect(url.searchParams.get("WorkflowName")).toBe("default");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ ContentValue: "hello" });
  });

  test("video review creation uses the video overload", async () => {
    const { fetch, calls } = mockFetch(() => json(["r1"]));
    const client = new OrchidClient({ fetch });
    const ids = await client.reviewsCreateVideoReviews(
      { teamName: "team" },
      [{ Content: "https://example.test/v.mp4", ContentId: "v1", Type: "Video", Status: "Pending" }]
    );
    expect(ids).toEqual(["r1"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("overload")).toBe("video");
  });

  test("video frame stream uploads multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.reviewsAddVideoFrameStream(
      { teamName: "team", reviewId: "r1", timescale: 1000 },
      new Blob([new Uint8Array([1, 2])], { type: "application/zip" }),
      "meta"
    );
    expect(calls[0]?.body).toBeInstanceOf(FormData);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("overload")).toBe("stream");
  });

  test("transcript moderation result posts the entry array", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.reviewsAddVideoTranscriptModerationResult(
      { teamName: "team", reviewId: "r1" },
      [{ Timestamp: "00:00:01", Terms: [{ Index: 0, Term: "bad" }] }]
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/contentmoderator/review/v1.0/teams/team/reviews/r1/transcriptmoderationresult"
    );
    expect(calls[0]?.method).toBe("PUT");
  });
});

describe("MCP tools generated from the operation table", () => {
  test("every tool has a strict schema rejecting unknown keys", () => {
    for (const tool of createMcpTools(new OrchidClient())) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("image moderation url tool dispatches through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ Text: "found" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "image_moderation_ocr_url_input");
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler({ body: { Value: "https://example.test/c.png" }, params: { language: "eng" } });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("overload")).toBe("url");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("language")).toBe("eng");
  });

  test("list update tool merges the body into the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: 4, Name: "renamed" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_management_term_lists_update", {
      listId: "4",
      body: { Name: "renamed" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ Name: "renamed" });
  });

  test("job details tool encodes the Job Id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "j1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reviews_get_job_details", { teamName: "team", JobId: "j1" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/contentmoderator/review/v1.0/teams/team/jobs/j1");
  });
});
