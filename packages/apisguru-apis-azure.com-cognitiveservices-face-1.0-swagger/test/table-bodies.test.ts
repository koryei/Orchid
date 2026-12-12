import { describe, expect, test } from "bun:test";
import { createClient } from "../src/client.js";
import { createMcpTools, type McpTool } from "../src/mcp.js";

interface Call {
  url: string;
  method: string;
  body: string | null;
}

interface Mock {
  fetch: typeof globalThis.fetch;
  calls: Call[];
  tool(name: string): McpTool;
}

function makeMock(payload: unknown): Mock {
  const calls: Call[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const fetchFn = impl as unknown as typeof globalThis.fetch;
  const tools = createMcpTools({ fetch: fetchFn });
  return {
    fetch: fetchFn,
    calls,
    tool: (name: string): McpTool => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) throw new Error(`missing tool ${name}`);
      return found;
    },
  };
}

const IMAGE = { url: "https://example.com/face.jpg" };

describe("body-carrying operations", () => {
  test("detect flattens its body under imageUrl and forwards query fields", async () => {
    const mock = makeMock([]);
    await mock.tool("face_detect_with_url").handler({
      imageUrl: IMAGE,
      returnFaceId: true,
      returnFaceAttributes: ["age"],
    });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("returnFaceId")).toBe("true");
    expect(url.searchParams.get("returnFaceAttributes")).toBe("age");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(IMAGE);
  });

  test("add-face operations send the image url as the body and the rest as query", async () => {
    const mock = makeMock({ persistedFaceId: "f1" });
    const result = await mock.tool("person_group_person_add_face_from_url").handler({
      personGroupId: "group-a",
      personId: "person-a",
      imageUrl: IMAGE,
      userData: "meta",
      targetFace: [1, 2, 3, 4],
    });
    expect(result).toEqual({ persistedFaceId: "f1" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/face/v1.0/persongroups/group-a/persons/person-a/persistedfaces");
    expect(url.searchParams.get("userData")).toBe("meta");
    expect(url.searchParams.get("targetFace")).toBe("1,2,3,4");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(IMAGE);
  });

  test("group rebuilds its flat body", async () => {
    const mock = makeMock({});
    await mock.tool("face_group").handler({ faceIds: ["a", "b"] });
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ faceIds: ["a", "b"] });
  });

  test("verify rebuilds its flat body", async () => {
    const mock = makeMock({});
    await mock.tool("face_verify_face_to_face").handler({ faceId1: "a", faceId2: "b" });
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ faceId1: "a", faceId2: "b" });
  });

  test("snapshot apply keeps the path and sends its nested body", async () => {
    const mock = makeMock({});
    await mock.tool("snapshot_apply").handler({ snapshotId: "snap-1", body: { objectId: "obj-1" } });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/face/v1.0/snapshots/snap-1/apply");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ objectId: "obj-1" });
  });

  test("update operations send the nested body unchanged", async () => {
    const mock = makeMock({});
    await mock.tool("large_face_list_update_face").handler({
      largeFaceListId: "list-a",
      persistedFaceId: "face-a",
      body: { userData: "u" },
    });
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ userData: "u" });
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("SDK methods accept a bare AbortSignal as trailing argument", async () => {
    const mock = makeMock([]);
    const client = createClient({ fetch: mock.fetch });
    const controller = new AbortController();
    await client.listSnapshots({}, controller.signal);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/face/v1.0/snapshots");
  });

  test("MCP schema rejects a non-http image url while the SDK forwards raw bodies", async () => {
    const mock = makeMock([]);
    const parsed = mock.tool("face_list_add_face_from_url").inputSchema.safeParse({
      faceListId: "list-a",
      imageUrl: { url: "file:///etc/passwd" },
    });
    expect(parsed.success).toBe(false);

    const client = createClient({ fetch: mock.fetch });
    await client.addFaceListFaceFromUrl("list-a", { body: { url: "file:///etc/passwd" } });
    expect(mock.calls.length).toBe(1);
  });
});
