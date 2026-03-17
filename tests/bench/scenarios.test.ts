import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_CACHE_SIZE } from "../../src/core/normalize-options.js";
import { oneShotBenchScenarios, repeatBenchScenarios } from "./scenarios.js";

describe("bench scenarios", () => {
  it("单次渲染组使用大于默认缓存的模板池", () => {
    expect(oneShotBenchScenarios).toHaveLength(3);

    for (const scenario of oneShotBenchScenarios as Array<{
      variants: Array<{ template: unknown }>;
    }>) {
      expect(scenario.variants.length).toBeGreaterThan(DEFAULT_CACHE_SIZE);
      expect(
        new Set(scenario.variants.map((variant) => JSON.stringify(variant.template))).size,
      ).toBe(scenario.variants.length);
    }
  });

  it("重复渲染组使用固定模板和大量 values 变体", () => {
    expect(repeatBenchScenarios).toHaveLength(3);

    for (const scenario of repeatBenchScenarios as Array<{
      valueCases: Array<{ label: string }>;
    }>) {
      expect(scenario.valueCases.length).toBeGreaterThanOrEqual(128);
      expect(new Set(scenario.valueCases.map((valueCase) => valueCase.label)).size).toBe(
        scenario.valueCases.length,
      );
    }
  });
});
