import { describe, expect, it } from "vite-plus/test";
import { FillError, fill } from "../src/index.js";

describe("fill", () => {
  it("处理字符串占位符", () => {
    const result = fill("Hello {{name}}", { name: "Lin" });

    expect(result.ok).toBe(true);
    expect(result.value).toBe("Hello Lin");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.replacedCount).toBe(1);
  });

  it("double_braces 支持非路径风格的直取 key", () => {
    const result = fill("{{full name}}|{{user:name}}|{{用户}}", {
      "full name": "Lin",
      "user:name": "u:1",
      用户: "小林",
    });

    expect(result.ok).toBe(true);
    expect(result.value).toBe("Lin|u:1|小林");
    expect(result.stats.placeholderCount).toBe(3);
  });

  it("默认只识别 double_braces", () => {
    const result = fill("Hello {name}", { name: "Lin" });
    expect(result.value).toBe("Hello {name}");
    expect(result.stats.placeholderCount).toBe(0);
  });

  it("single_braces 不匹配双大括号", () => {
    const result = fill("Hello {{name}}", { name: "Lin" }, { format: "single_braces" });
    expect(result.value).toBe("Hello {{name}}");
    expect(result.stats.placeholderCount).toBe(0);
  });

  it("深度处理对象和数组", () => {
    const input = {
      title: "{{user.name}}",
      items: ["{{items.0}}", "{{items.1}}"],
    };

    const result = fill(input, {
      items: ["A", "B"],
      user: { name: "Lin" },
    });

    expect(result.value).toEqual({
      title: "Lin",
      items: ["A", "B"],
    });
  });

  it("支持任意数字段路径", () => {
    const result = fill(
      {
        first: "{{items.0}}",
        nested: "{{items.1.name}}",
        matrix: "{{matrix.1.2}}",
      },
      {
        items: ["First", { name: "Alpha" }],
        matrix: [
          [0, 1, 2],
          [3, 4, 5],
        ],
      },
    );

    expect(result.value).toEqual({
      first: "First",
      nested: "Alpha",
      matrix: 5,
    });
  });

  it("对缺失值使用 0 作为默认值", () => {
    const result = fill("Count: {{count}}", {}, { defaultValue: 0 });
    expect(result.value).toBe("Count: 0");
  });

  it("对缺失值使用 false 作为默认值", () => {
    const result = fill("Enabled: {{enabled}}", {}, { defaultValue: false });
    expect(result.value).toBe("Enabled: false");
  });

  it("对缺失值使用 null 作为默认值", () => {
    const result = fill("Value: {{value}}", {}, { defaultValue: null });
    expect(result.value).toBe("Value: null");
  });

  it("对缺失值使用空字符串作为默认值", () => {
    const result = fill("Value:[{{value}}]", {}, { defaultValue: "" });
    expect(result.value).toBe("Value:[]");
  });

  it("缺失值命中 defaultValue 时降级为 warning", () => {
    const result = fill("Hello {{name}}", {}, { defaultValue: "Guest" });
    expect(result.value).toBe("Hello Guest");
    expect(result.stats.errorCount).toBe(0);
    expect(result.stats.warningCount).toBe(1);
    expect(result.issues[0]?.severity).toBe("warning");
  });

  it("defaultValue 为 undefined 时视为未设置", () => {
    const result = fill("Value: {{value}}", {}, { defaultValue: undefined } as any);
    expect(result.ok).toBe(false);
    expect(result.value).toBe("Value: {{value}}");
  });

  it("对映射为 undefined 的值使用默认值", () => {
    const result = fill("Value: {{value}}", { value: undefined }, { defaultValue: "N/A" });
    expect(result.value).toBe("Value: N/A");
  });

  it("treatUndefinedAsMissing 时对 undefined 记录缺失", () => {
    const result = fill(
      "Value: {{value}}",
      { value: undefined },
      { treatUndefinedAsMissing: true },
    );

    expect(result.ok).toBe(false);
    expect(result.value).toBe("Value: {{value}}");
    expect(result.issues[0]?.code).toBe("missing_value");
  });

  it("对映射为 null 的值输出 null 字符串", () => {
    const result = fill("Value: {{value}}", { value: null }, { defaultValue: "N/A" });
    expect(result.value).toBe("Value: null");
  });

  it("支持 BigInt 在模板字符串中渲染", () => {
    const result = fill("ID: {{id}}", { id: 9007199254740993n });
    expect(result.value).toBe("ID: 9007199254740993");
  });

  it("支持 Symbol 在模板字符串中渲染", () => {
    const token = Symbol("token");
    const result = fill("Token: {{token}}", { token });
    expect(result.value).toBe(`Token: ${String(token)}`);
  });

  it("纯占位符字符串返回原始类型", () => {
    const date = new Date("2024-01-01T00:00:00.000Z");
    const obj = { name: "Lin" };
    const arr = [1, 2, 3];

    expect(fill("{{value}}", { value: 12 }).value).toBe(12);
    expect(fill("{{value}}", { value: false }).value).toBe(false);
    expect(fill("{{value}}", { value: null }).value).toBeNull();
    expect(fill("{{value}}", { value: 12n }).value).toBe(12n);
    expect(fill("{{value}}", { value: date }).value).toBe(date);
    expect(fill("{{value}}", { value: obj }).value).toBe(obj);
    expect(fill("{{value}}", { value: arr }).value).toBe(arr);
  });

  it("默认不执行函数", () => {
    const result = fill("Now: {{now}}", {
      now: () => "ignored",
    });

    expect(result.value).toBe("Now: {{now}}");
    expect(result.stats.skippedCount).toBe(1);
  });

  it("启用 executeFunctions 后执行同步函数", () => {
    const result = fill(
      "Now: {{now}}",
      {
        now: () => "ready",
      },
      { executeFunctions: true },
    );

    expect(result.value).toBe("Now: ready");
  });

  it("executeFunctions 下不缓存路径解析", () => {
    const values: Record<string, any> = {
      b: "before",
      a: () => {
        values.b = "after";
        return "x";
      },
    };

    const result = fill("{{b}}-{{a}}-{{b}}", values, { executeFunctions: true });

    expect(result.value).toBe("before-x-after");
  });

  it("函数可接收 context 参数", () => {
    const result = fill(
      {
        greeting: "Hello {{name}}",
      },
      {
        user: "Lin",
        name: (ctx) => {
          const key = ctx?.key ?? "";
          const user = typeof ctx?.values.user === "string" ? ctx.values.user : "";
          const path = ctx?.path ? ctx.path.join(".") : "";
          return `${key}:${user}:${path}`;
        },
      },
      { executeFunctions: true },
    );

    expect(result.value).toEqual({
      greeting: "Hello name:Lin:greeting",
    });
  });

  it("onError 为 collect 时收集错误", () => {
    const result = fill("Hello {{missing}}", {}, { onError: "collect" });

    expect(result.ok).toBe(false);
    expect(result.value).toBe("Hello {{missing}}");
    expect(result.issues).toHaveLength(1);
    expect(result.stats.errorCount).toBe(1);
  });

  it("onError 为 throw 时抛出 FillError", () => {
    expect(() => fill("Hello {{missing}}", {}, { onError: "throw" })).toThrow(FillError);
  });

  it("maxDepth 控制递归深度", () => {
    const input = { nested: { value: "{{name}}" } };
    const result = fill(input, { name: "Lin" }, { maxDepth: 0 });

    expect(result.ok).toBe(false);
    expect(result.value).toBe(input);
    expect(result.issues[0]?.code).toBe("max_depth_exceeded");
  });

  it("maxDepth 不允许负数", () => {
    expect(() => fill("{{name}}", { name: "Lin" }, { maxDepth: -1 })).toThrow(FillError);
  });

  it("maxDepth 小数会向下取整", () => {
    const input = { nested: { value: "{{name}}" } };
    const result = fill(input, { name: "Lin" }, { maxDepth: 1.9 });

    expect(result.ok).toBe(false);
    expect(result.value).toBe(input);
    expect(result.issues[0]?.code).toBe("max_depth_exceeded");
  });

  it("只导出命名 API，不依赖默认导出", () => {
    expect(typeof fill).toBe("function");
  });
});
