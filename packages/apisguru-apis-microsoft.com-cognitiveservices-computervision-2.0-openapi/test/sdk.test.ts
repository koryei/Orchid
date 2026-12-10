import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ComputerVisionClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  AnalyzeImageInput,
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  createMcpTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  body: string | null;
}

const ANALYZE_RESULT = {
  categories: [{ name: "people_", score: 0.83984375 }],
  adult: { adultScore: 0.0934, isAdultContent: false, isRacyContent: false, racyScore: 0.0686 },
  color: {
    dominantColorForeground: "Brown",
    dominantColorBackground: "Brown",
    dominantColors: ["Brown", "Black"],
    accentColor: "873B59",
    isBWImg: false,
  },
  description: { tags: ["person", "man"], captions: [{ text: "A man on a bench", confidence: 0.48 }] },
  faces: [{ age: 44, gender: "Male", faceRectangle: { top: 160, left: 593, width: 250, height: 250 } }],
  imageType: { clipArtType: 0, lineDrawingType: 0 },
  metadata: { width: 1500, height: 1000, format: "Jpeg" },
  requestId: "0dbec5ad-a3d3-4f7e-96b4-dfd57efe967d",
  tags: [{ name: "person", confidence: 0.9897 }],
};

const OCR_RESULT = {
  language: "en",
  textAngle: -2.0000000000000338,
  orientation: "Up",
  regions: [
    {
      boundingBox: "462,379,497,258",
      lines: [{ boundingBox: "462,379,497,74", words: [{ boundingBox: "462,379,41,73", text: "A" }] }],
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function binaryResponse(text: string): Response {
  return new Response(text, {
    status: 200,
    headers: { "Content-Type": "application/octet-stream" },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = init?.body;
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: new Headers(init?.headers).get("content-type"),
      body: typeof body === "string" ? body : null,
    });
    return queue.shift() ?? jsonResponse({ code: "Unspecified", message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const IMAGE_URL = { url: "https://example.com/cat.jpg" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every Computer Vision operation", () => {
    expect(SDK_ENDPOINTS.length as number).toBe(9);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /analyze",
      "POST /areaOfInterest",
      "POST /describe",
      "POST /detect",
      "POST /generateThumbnail",
      "GET /models",
      "POST /models/{model}/analyze",
      "POST /ocr",
      "POST /tag",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length as number).toBe(SDK_ENDPOINTS.length as number);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const match = SDK_ENDPOINTS.find(
        (endpoint) => endpoint.method === tool.method && endpoint.path === tool.path
      );
      expect(tool.operationId).toBe(match?.operationId ?? "");
    }
  });
});

describe("ComputerVisionClient", () => {
  test("analyzeImage posts an image URL body with feature query parameters", async () => {
    const mock = makeFetch([jsonResponse(ANALYZE_RESULT)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "sub-key" });
    const result = await client.analyzeImage({
      image: IMAGE_URL,
      visualFeatures: ["Categories", "Tags", "Description"],
      details: ["Celebrities"],
      language: "en",
    });

    expect(result.categories?.[0]?.name).toBe("people_");
    expect(result.adult?.isAdultContent).toBe(false);
    expect(result.faces?.[0]?.faceRectangle?.width).toBe(250);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(IMAGE_URL);
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://westcentralus.api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/vision/v2.0/analyze");
    expect(url.searchParams.get("visualFeatures")).toBe("Categories,Tags,Description");
    expect(url.searchParams.get("details")).toBe("Celebrities");
    expect(url.searchParams.get("language")).toBe("en");
  });

  test("analyzeImage uploads raw bytes with the octet-stream content type", async () => {
    const mock = makeFetch([jsonResponse(ANALYZE_RESULT)]);
    const client = new ComputerVisionClient({ fetch: mock.fetch, baseUrl: "https://example.test/vision/v2.0" });
    await client.analyzeImage({ image: { data: new Uint8Array([1, 2, 3]) } });

    expect(mock.calls[0]?.contentType).toBe("application/octet-stream");
    expect(mock.calls[0]?.body).toBeNull();
  });

  test("describeImage sends maxCandidates and language", async () => {
    const mock = makeFetch([jsonResponse({ description: { captions: [{ text: "A cat", confidence: 0.9 }] } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.describeImage({ image: IMAGE_URL, maxCandidates: 3, language: "ja" });

    expect(result.description?.captions?.[0]?.text).toBe("A cat");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("maxCandidates")).toBe("3");
    expect(url.searchParams.get("language")).toBe("ja");
  });

  test("getAreaOfInterest and detectObjects hit their own paths", async () => {
    const mock = makeFetch([
      jsonResponse({ areaOfInterest: { x: 160, y: 0, w: 950, h: 951 } }),
      jsonResponse({ objects: [{ object: "tree", confidence: 0.9 }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const area = await client.getAreaOfInterest(IMAGE_URL);
    expect(area.areaOfInterest?.w).toBe(950);

    const detected = await client.detectObjects(IMAGE_URL);
    expect(detected.objects?.[0]?.object).toBe("tree");

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/vision/v2.0/areaOfInterest");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/vision/v2.0/detect");
  });

  test("generateThumbnail returns binary bytes and validates dimensions", async () => {
    const mock = makeFetch([binaryResponse("PNG")]);
    const client = createClient({ fetch: mock.fetch });
    const bytes = await client.generateThumbnail({
      image: IMAGE_URL,
      width: 500,
      height: 500,
      smartCropping: true,
    });

    expect(Array.from(bytes)).toEqual([80, 78, 71]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("width")).toBe("500");
    expect(url.searchParams.get("height")).toBe("500");
    expect(url.searchParams.get("smartCropping")).toBe("true");

    await expect(client.generateThumbnail({ image: IMAGE_URL, width: 0, height: 10 })).rejects.toThrow(
      "width must be between 1 and 1024"
    );
    await expect(client.generateThumbnail({ image: IMAGE_URL, width: 10, height: 5000 })).rejects.toThrow(
      "height must be between 1 and 1024"
    );
  });

  test("listModels issues a GET without a body", async () => {
    const mock = makeFetch([jsonResponse({ models: [{ name: "celebrities", categories: ["people_"] }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listModels();

    expect(result.models?.[0]?.name).toBe("celebrities");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.body).toBeNull();
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/vision/v2.0/models");
  });

  test("analyzeImageByDomain encodes the model path parameter and blocks traversal", async () => {
    const mock = makeFetch([jsonResponse({ result: { celebrities: [] }, requestId: "abc" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.analyzeImageByDomain({ model: "celebrities", image: IMAGE_URL, language: "es" });

    expect(result.requestId).toBe("abc");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v2.0/models/celebrities/analyze");
    expect(url.searchParams.get("language")).toBe("es");

    await expect(client.analyzeImageByDomain({ model: "../admin", image: IMAGE_URL })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(mock.calls.length as number).toBe(1);
  });

  test("recognizePrintedText sends detectOrientation and language", async () => {
    const mock = makeFetch([jsonResponse(OCR_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.recognizePrintedText({
      image: IMAGE_URL,
      detectOrientation: true,
      language: "zh-Hans",
    });

    expect(result.regions?.[0]?.lines?.[0]?.words?.[0]?.text).toBe("A");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("detectOrientation")).toBe("true");
    expect(url.searchParams.get("language")).toBe("zh-Hans");
  });

  test("tagImage returns tags and confidence scores", async () => {
    const mock = makeFetch([jsonResponse({ tags: [{ name: "grass", confidence: 0.99 }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.tagImage({ image: IMAGE_URL });

    expect(result.tags?.[0]?.confidence).toBe(0.99);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/vision/v2.0/tag");
  });

  test("retries 429 and 503 responses before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ code: "Unspecified" }, 429, { "Retry-After": "0" }),
      jsonResponse({ code: "Unspecified" }, 503),
      jsonResponse({ models: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listModels();

    expect(result.models).toEqual([]);
    expect(mock.calls.length as number).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: "InvalidModel", message: "no such model" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.listModels().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length as number).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listModels()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects non-http base URLs", async () => {
    const mock = makeFetch([jsonResponse({ models: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "javascript:alert(1)" });

    await expect(client.listModels()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length as number).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  const tools = createMcpTools({ fetch: makeFetch([]).fetch });
  const [analyzeTool, areaTool, describeTool, detectTool, thumbnailTool, modelsTool, domainTool, ocrTool, tagTool] =
    tools;

  test("every tool exposes strict Zod schemas", () => {
    expect(AnalyzeImageInput.safeParse({ image: IMAGE_URL, extra: 1 }).success).toBe(false);
    expect(AnalyzeImageInput.safeParse({ image: IMAGE_URL, language: "fr" }).success).toBe(false);
    expect(modelsTool.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("tag_image").path).toBe("/tag");
    expect(MCP_TOOLS_BY_NAME.list_models.method).toBe("GET");
  });

  test("analyze_image handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(ANALYZE_RESULT)]);
    const tool = createMcpTools({ fetch: mock.fetch })[0];
    const parsed = tool.inputSchema.safeParse({ image: IMAGE_URL, visualFeatures: ["Tags"] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.tags?.[0]?.name).toBe("person");
    expect(mock.calls.length as number).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("visualFeatures")).toBe("Tags");
  });

  test("area of interest, describe and detect handlers reach their endpoints", async () => {
    const mock = makeFetch([
      jsonResponse({ areaOfInterest: { x: 1, y: 2, w: 3, h: 4 } }),
      jsonResponse({ description: { tags: ["cat"] } }),
      jsonResponse({ objects: [{ object: "car", confidence: 0.5 }] }),
    ]);
    const local = createMcpTools({ fetch: mock.fetch });

    const area = await local[1].handler({ image: IMAGE_URL });
    expect(area.areaOfInterest?.h).toBe(4);

    const described = await local[2].handler({ image: IMAGE_URL, maxCandidates: 2 });
    expect(described.description?.tags).toEqual(["cat"]);

    const detected = await local[3].handler({ image: IMAGE_URL });
    expect(detected.objects?.[0]?.confidence).toBe(0.5);

    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/vision/v2.0/areaOfInterest",
      "/vision/v2.0/describe",
      "/vision/v2.0/detect",
    ]);
  });

  test("thumbnail, models, domain, ocr and tag handlers are executable", async () => {
    const mock = makeFetch([
      binaryResponse("AB"),
      jsonResponse({ models: [{ name: "landmarks" }] }),
      jsonResponse({ result: { landmarks: [] } }),
      jsonResponse(OCR_RESULT),
      jsonResponse({ tags: [{ name: "sky", confidence: 0.7 }] }),
    ]);
    const local = createMcpTools({ fetch: mock.fetch });

    const thumb = await local[4].handler({ image: IMAGE_URL, width: 64, height: 64 });
    expect(Array.from(thumb)).toEqual([65, 66]);

    const models = await local[5].handler({});
    expect(models.models?.[0]?.name).toBe("landmarks");

    const domain = await local[6].handler({ model: "landmarks", image: IMAGE_URL });
    expect(domain.result).toBeDefined();

    const ocr = await local[7].handler({ image: IMAGE_URL, detectOrientation: false });
    expect(ocr.orientation).toBe("Up");

    const tags = await local[8].handler({ image: IMAGE_URL, language: "zh" });
    expect(tags.tags?.[0]?.name).toBe("sky");

    expect(mock.calls.length as number).toBe(5);
    expect(new URL(mock.calls[4]?.url ?? "").searchParams.get("language")).toBe("zh");
  });

  test("handlers reject invalid input before any request", async () => {
    const mock = makeFetch([]);
    const local = createMcpTools({ fetch: mock.fetch });

    expect(local[0].inputSchema.safeParse({ image: IMAGE_URL, language: "de" }).success).toBe(false);
    expect(local[4].inputSchema.safeParse({ image: IMAGE_URL, width: 5000, height: 10 }).success).toBe(false);
    expect(local[6].inputSchema.safeParse({ model: "", image: IMAGE_URL }).success).toBe(false);
    expect(local[8].inputSchema.safeParse({ image: { url: "not-a-url" } }).success).toBe(false);
    await expect(local[4].handler({ image: IMAGE_URL, width: 5000, height: 10 })).rejects.toThrow();
    expect(mock.calls.length as number).toBe(0);
  });

  test("default MCP_TOOLS export keeps metadata for all nine operations", () => {
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual([
      "analyze_image",
      "get_area_of_interest",
      "describe_image",
      "detect_objects",
      "generate_thumbnail",
      "list_models",
      "analyze_image_by_domain",
      "recognize_printed_text",
      "tag_image",
    ]);
    expect(analyzeTool.method).toBe("POST");
    expect(areaTool.path).toBe("/areaOfInterest");
    expect(describeTool.operationId).toBe("DescribeImage");
    expect(detectTool.operationId).toBe("DetectObjects");
    expect(thumbnailTool.path).toBe("/generateThumbnail");
    expect(modelsTool.path).toBe("/models");
    expect(domainTool.path).toBe("/models/{model}/analyze");
    expect(ocrTool.operationId).toBe("RecognizePrintedText");
    expect(tagTool.operationId).toBe("TagImage");
  });
});
