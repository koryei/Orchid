import { describe, expect, it } from "bun:test";
import { SDK_ENDPOINTS } from "../src/index";
import { RECORDED_ENDPOINT_COUNT } from "./spec-count";

describe("catalog size", () => {
  it("matches the recorded endpoint count of the source specification", () => {
    expect(SDK_ENDPOINTS.length).toBe(RECORDED_ENDPOINT_COUNT);
  });
});
