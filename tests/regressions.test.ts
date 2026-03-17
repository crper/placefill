import { describe, expect, it } from "vite-plus/test";
import { fill } from "../src/index.js";

function createPlaceholderSeries(
  format: "double_braces" | "single_braces" | "dollar_braces" | "percent",
  count: number,
): string {
  const wrap = (key: string) => {
    switch (format) {
      case "double_braces":
        return `{{${key}}}`;
      case "single_braces":
        return `{${key}}`;
      case "dollar_braces":
        return `\${${key}}`;
      case "percent":
        return `%${key}%`;
    }
  };

  return Array.from({ length: count }, (_, index) => wrap(`value${index}`)).join("|");
}

describe("regressions", () => {
  it("不会漏处理数组第 33 项之后的占位符", () => {
    const input = Array.from({ length: 40 }, (_, index) =>
      index === 39 ? "Hello {{name}}" : "plain",
    );
    const result = fill(input, { name: "Lin" });

    expect(result.value[39]).toBe("Hello Lin");
  });

  it("不会漏处理对象第 33 个键之后的占位符", () => {
    const input = Object.fromEntries(
      Array.from({ length: 40 }, (_, index) => [
        String(index),
        index === 39 ? "Hello {{name}}" : "plain",
      ]),
    );

    const result = fill(input, { name: "Lin" });
    expect(result.value["39"]).toBe("Hello Lin");
  });

  it("所有格式在大量占位符场景下保持一致", () => {
    const values = Object.fromEntries(
      Array.from({ length: 80 }, (_, index) => [`value${index}`, String(index)]),
    );

    const expected = Array.from({ length: 80 }, (_, index) => String(index)).join("|");

    expect(fill(createPlaceholderSeries("double_braces", 80), values).value).toBe(expected);
    expect(
      fill(createPlaceholderSeries("single_braces", 80), values, { format: "single_braces" }).value,
    ).toBe(expected);
    expect(
      fill(createPlaceholderSeries("dollar_braces", 80), values, { format: "dollar_braces" }).value,
    ).toBe(expected);
    expect(fill(createPlaceholderSeries("percent", 80), values, { format: "percent" }).value).toBe(
      expected,
    );
  });

  it("检测循环引用并给出路径", () => {
    const target: Record<string, unknown> = {};
    target.self = target;

    const result = fill({ target }, {});

    expect(result.ok).toBe(false);
    expect(result.issues[0]?.code).toBe("circular_reference");
    expect(result.issues[0]?.path).toEqual(["target", "self"]);
  });

  it("single_braces 不会误吃 double_braces", () => {
    const result = fill("Hello {{name}}", { name: "Lin" }, { format: "single_braces" });

    expect(result.value).toBe("Hello {{name}}");
    expect(result.stats.placeholderCount).toBe(0);
  });

  it("single_braces 跳过双大括号内部", () => {
    const result = fill("A {{x}} B {y}", { x: "bad", y: "good" }, { format: "single_braces" });

    expect(result.value).toBe("A {{x}} B good");
  });

  it("single_braces 跳过非路径语法的大括号文本", () => {
    const result = fill(
      "payload: {name: x} and {user}",
      { user: "Lin" },
      { format: "single_braces" },
    );

    expect(result.value).toBe("payload: {name: x} and Lin");
    expect(result.ok).toBe(true);
    expect(result.stats.placeholderCount).toBe(1);
  });

  it("dollar_braces 跳过非路径语法的模板字面量文本", () => {
    const result = fill(
      "code ${ amount: 1 } and ${user}",
      { user: "Lin" },
      { format: "dollar_braces" },
    );

    expect(result.value).toBe("code ${ amount: 1 } and Lin");
    expect(result.ok).toBe(true);
    expect(result.stats.placeholderCount).toBe(1);
  });

  it("percent 格式跳过普通百分号文本", () => {
    const result = fill("CPU 95% / mem 80% / user %name%", { name: "Lin" }, { format: "percent" });

    expect(result.value).toBe("CPU 95% / mem 80% / user Lin");
    expect(result.ok).toBe(true);
    expect(result.stats.placeholderCount).toBe(1);
  });

  it("double_braces 继续支持占位符两侧空白", () => {
    const result = fill("Hello {{ name }}", { name: "Lin" });

    expect(result.value).toBe("Hello Lin");
    expect(result.ok).toBe(true);
  });

  it("数组路径的前导零索引不会静默解析成其他下标", () => {
    const result = fill("{{items.01.name}}", { items: [{ name: "A" }, { name: "B" }] });

    expect(result.value).toBe("{{items.01.name}}");
    expect(result.ok).toBe(false);
    expect(result.issues[0]?.code).toBe("missing_value");
  });

  it("对象上的前导零数字键仍可按原键访问", () => {
    const result = fill("{{map.01}}", { map: { "01": "x", "1": "y" } });

    expect(result.value).toBe("x");
    expect(result.ok).toBe(true);
  });

  it("没有变化时保持原对象引用", () => {
    const input = {
      title: "plain",
      nested: { value: "plain" },
    };

    const result = fill(input, { name: "Lin" });
    expect(result.value).toBe(input);
  });

  it("有变化时启用 copy-on-write", () => {
    const shared = { stable: "plain" };
    const input = {
      shared,
      title: "Hello {{name}}",
    };

    const result = fill(input, { name: "Lin" });

    expect(result.value).not.toBe(input);
    expect(result.value.shared).toBe(shared);
    expect(result.value.title).toBe("Hello Lin");
  });
});
