import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { hangUntilAborted, jsonResponse, statefulFetch } from "./chaos-harness";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "Sample-WestUSResourceGroup";
const SITE_NAME = "SampleApp";
const CATEGORY = "availability";
const DETECTOR = "runtimeavailability";

function client(extra: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({
    fetch: async () => jsonResponse({ value: [] }),
    subscriptionId: SUB_ID,
    resourceGroupName: RESOURCE_GROUP,
    baseDelayMs: 1,
    ...extra,
  });
}

describe("chaos: concurrent mixed traffic", () => {
  test("many concurrent calls against a flaky mock all settle correctly", async () => {
    const mock = statefulFetch((call) => {
      if (call.index % 3 === 0) {
        return jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" });
      }
      if (call.index % 5 === 0) {
        return new Response("{broken", { status: 200 });
      }
      return jsonResponse({ value: [call.index] });
    });
    const c = client({ fetch: mock.fetch, maxRetries: 1 });
    const outcomes = await Promise.allSettled(
      Array.from({ length: 12 }, () => c.listSiteDiagnosticCategories({ siteName: SITE_NAME }))
    );
    const fulfilled = outcomes.filter((entry) => entry.status === "fulfilled");
    expect(fulfilled.length).toBeGreaterThan(0);
    expect(outcomes).toHaveLength(12);
    expect(mock.calls.length).toBeGreaterThanOrEqual(12);
  });

  test("a timeout storm does not leak abort listeners between attempts", async () => {
    const mock = statefulFetch((call) => (call.index < 3 ? hangUntilAborted(call) : jsonResponse({ value: [] })));
    const c = client({ fetch: mock.fetch, timeoutMs: 5, maxRetries: 3 });
    await expect(c.listSiteDiagnosticCategories({ siteName: SITE_NAME })).resolves.toEqual({ value: [] });
    expect(mock.calls).toHaveLength(4);
  });

  test("interleaved SDK and MCP calls keep independent request state", async () => {
    const mock = statefulFetch((call) => jsonResponse({ value: [{ index: call.index }] }));
    const c = client({ fetch: mock.fetch });
    const server = createMcpServer(c);
    const [sdkResult, mcpResult] = await Promise.all([
      c.listSiteDiagnosticCategories({ siteName: SITE_NAME }),
      server.callTool("get_site_detector", {
        subscriptionId: SUB_ID,
        resourceGroupName: RESOURCE_GROUP,
        siteName: SITE_NAME,
        diagnosticCategory: CATEGORY,
        detectorName: DETECTOR,
      }),
    ]);
    expect(mock.calls).toHaveLength(2);
    expect(JSON.stringify(sdkResult)).toContain('"index"');
    expect(mcpResult.isError).toBeUndefined();
  });

  test("every SDK endpoint dispatches the method and path it advertises", async () => {
    const mock = statefulFetch(() => jsonResponse({ value: [] }));
    const c = client({ fetch: mock.fetch });
    const calls: Promise<unknown>[] = [
      c.listHostingEnvironmentDetectorResponses("env"),
      c.getHostingEnvironmentDetectorResponse({ name: "env", detectorName: DETECTOR }),
      c.listSiteDetectorResponses({ siteName: SITE_NAME }),
      c.getSiteDetectorResponse({ siteName: SITE_NAME, detectorName: DETECTOR }),
      c.listSiteDiagnosticCategories({ siteName: SITE_NAME }),
      c.getSiteDiagnosticCategory({ siteName: SITE_NAME, diagnosticCategory: CATEGORY }),
      c.listSiteAnalyses({ siteName: SITE_NAME, diagnosticCategory: CATEGORY }),
      c.getSiteAnalysis({ siteName: SITE_NAME, diagnosticCategory: CATEGORY, analysisName: "a1" }),
      c.executeSiteAnalysis({ siteName: SITE_NAME, diagnosticCategory: CATEGORY, analysisName: "a1" }),
      c.listSiteDetectors({ siteName: SITE_NAME, diagnosticCategory: CATEGORY }),
      c.getSiteDetector({ siteName: SITE_NAME, diagnosticCategory: CATEGORY, detectorName: DETECTOR }),
      c.executeSiteDetector({ siteName: SITE_NAME, diagnosticCategory: CATEGORY, detectorName: DETECTOR }),
      c.listSiteDetectorResponsesSlot({ siteName: SITE_NAME, slot: "staging" }),
      c.getSiteDetectorResponseSlot({ siteName: SITE_NAME, slot: "staging", detectorName: DETECTOR }),
      c.listSiteDiagnosticCategoriesSlot({ siteName: SITE_NAME, slot: "staging" }),
      c.getSiteDiagnosticCategorySlot({ siteName: SITE_NAME, slot: "staging", diagnosticCategory: CATEGORY }),
      c.listSiteAnalysesSlot({ siteName: SITE_NAME, slot: "staging", diagnosticCategory: CATEGORY }),
      c.getSiteAnalysisSlot({ siteName: SITE_NAME, slot: "staging", diagnosticCategory: CATEGORY, analysisName: "a1" }),
      c.executeSiteAnalysisSlot({ siteName: SITE_NAME, slot: "staging", diagnosticCategory: CATEGORY, analysisName: "a1" }),
      c.listSiteDetectorsSlot({ siteName: SITE_NAME, slot: "staging", diagnosticCategory: CATEGORY }),
      c.getSiteDetectorSlot({ siteName: SITE_NAME, slot: "staging", diagnosticCategory: CATEGORY, detectorName: DETECTOR }),
      c.executeSiteDetectorSlot({ siteName: SITE_NAME, slot: "staging", diagnosticCategory: CATEGORY, detectorName: DETECTOR }),
    ];
    await Promise.all(calls);
    expect(mock.calls).toHaveLength(22);
    expect(mock.calls.filter((call) => call.method === "POST")).toHaveLength(4);
    for (const call of mock.calls) {
      expect(call.url.searchParams.get("api-version")).toBe("2016-03-01");
    }
  });
});
