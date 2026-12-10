import { describe, expect, test } from "bun:test";
import { ApiError, FaceClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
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
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const DETECTED = [
  {
    faceId: "c5c24a82-6845-4031-9d5d-978df9175426",
    faceRectangle: { top: 54, left: 394, width: 78, height: 78 },
    recognitionModel: "recognition_01",
  },
];

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every documented operation once", () => {
    expect(SDK_ENDPOINTS.length).toBe(63);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(63);
    expect(keys.has("POST /detect")).toBe(true);
    expect(keys.has("GET /operations/{operationId}")).toBe(true);
    expect(keys.has("POST /verify")).toBe(true);
    expect(
      keys.has("DELETE /persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}")
    ).toBe(true);
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(63);
    for (const entry of SDK_ENDPOINTS) {
      const match = MCP_TOOLS.find(
        (candidate) => candidate.method === entry.method && candidate.path === entry.path
      );
      expect(match).toBeDefined();
      expect(match?.operationId).toBe(entry.operationId);
      expect(typeof match?.handler).toBe("function");
      expect(typeof match?.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("FaceClient", () => {
  test("detect sends query parameters, subscription header and JSON body", async () => {
    const mock = makeFetch([jsonResponse(DETECTED)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "sub-key" });
    const faces = await client.detectWithUrl({
      body: { url: "https://example.com/face.jpg" },
      returnFaceId: true,
      returnFaceAttributes: ["age", "gender"],
      detectionModel: "detection_02",
    });

    expect(faces.length).toBe(1);
    expect(faces[0]?.faceRectangle.width).toBe(78);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/face/v1.0/detect");
    expect(url.searchParams.get("returnFaceId")).toBe("true");
    expect(url.searchParams.get("returnFaceAttributes")).toBe("age,gender");
    expect(url.searchParams.get("detectionModel")).toBe("detection_02");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ url: "https://example.com/face.jpg" });
  });

  test("path parameters are encoded, joined to the base path and validated", async () => {
    const mock = makeFetch([jsonResponse({ faceListId: "sample", name: "list1" })]);
    const client = new FaceClient({ fetch: mock.fetch, baseUrl: "https://example.test/face/v1.0" });
    await client.getFaceList("sample-list", { returnRecognitionModel: true });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/face/v1.0/facelists/sample-list");
    expect(url.searchParams.get("returnRecognitionModel")).toBe("true");

    expect(() => client.getFaceList("")).toThrow("Path parameter must not be empty");
  });

  test("training endpoints accept a 202 with an empty body", async () => {
    const mock = makeFetch([new Response(null, { status: 202 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.trainPersonGroup("abc");

    expect(result).toBeUndefined();
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/face/v1.0/persongroups/abc/train");
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ isIdentical: true, confidence: 0.9 }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.verifyFaceToFace({ faceId1: "a", faceId2: "b" });

    expect(result.isIdentical).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 before giving up and surfaces ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listFaceLists()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("does not retry a 404", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPersonGroup("abc")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a malformed JSON body on a successful response", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listSnapshots()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.listSnapshots()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects non-http base urls", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listSnapshots()).rejects.toThrow("Unsupported protocol");
  });

  test("array query parameters are comma joined", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });
    await client.listSnapshots({ type: "FaceList", applyScope: ["id-1", "id-2"] });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("type")).toBe("FaceList");
    expect(url.searchParams.get("applyScope")).toBe("id-1,id-2");
  });
});

describe("MCP tool handlers", () => {
  test("face_detect_with_url handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(DETECTED)]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "face_detect_with_url");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ imageUrl: { url: "https://example.com/a.jpg" } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(Array.isArray(result)).toBe(true);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/face/v1.0/detect");
  });

  test("schemas reject invalid input such as a bad collection id", () => {
    const tool = findTool("face_list_create");
    expect(tool).toBeDefined();
    const bad = tool?.inputSchema.safeParse({ faceListId: "UPPER CASE", body: {} });
    expect(bad?.success).toBe(false);
    const good = tool?.inputSchema.safeParse({ faceListId: "sample-list", body: { name: "n" } });
    expect(good?.success).toBe(true);
  });

  test("schemas accept documented fields and reject missing required ones", () => {
    const tool = findTool("face_verify_face_to_face");
    const parsed = tool?.inputSchema.safeParse({ faceId1: "a", faceId2: "b" });
    expect(parsed?.success).toBe(true);
    const invalid = tool?.inputSchema.safeParse({ faceId1: "a" });
    expect(invalid?.success).toBe(false);
  });

  test("handler errors surface from the underlying client", async () => {
    const mock = makeFetch([jsonResponse({ error: "boom" }, 400)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "person_group_delete");
    expect(tool).toBeDefined();
    await expect(tool?.handler({ personGroupId: "abc" })).rejects.toBeInstanceOf(ApiError);
  });
});
