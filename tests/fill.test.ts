import { describe, expect, it } from "vite-plus/test";
import { FillError, fill } from "../src/index.js";

function getThrownError(action: () => unknown): unknown {
  try {
    action();
    throw new Error("Expected action to throw");
  } catch (error) {
    if (error instanceof Error && error.message === "Expected action to throw") {
      throw error;
    }

    return error;
  }
}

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
    expect(result.issues[0]).toMatchObject({
      code: "missing_value",
      message: '找不到占位符 "value" 对应的值',
      path: [],
      severity: "error",
    });
  });

  it("outer runtime boundary converts getter throws into unexpected_error", () => {
    const values = {
      user: {},
    } as Record<string, unknown>;
    Object.defineProperty(values.user, "name", {
      enumerable: true,
      get() {
        throw new Error("getter boom");
      },
    });

    const result = fill({ title: "Hello {{user.name}}" }, values as never);

    expect(result.ok).toBe(false);
    expect(result.value).toEqual({ title: "Hello {{user.name}}" });
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({
      code: "unexpected_error",
      message: "未预期的运行时错误: getter boom",
      path: [],
      severity: "error",
    });
  });

  it("onError 为 throw 时将 outer runtime boundary 错误抛为 FillError", () => {
    const values = {
      user: {},
    } as Record<string, unknown>;
    Object.defineProperty(values.user, "name", {
      enumerable: true,
      get() {
        throw new Error("getter boom");
      },
    });

    const error = getThrownError(() =>
      fill({ title: "Hello {{user.name}}" }, values as never, { onError: "throw" }),
    );

    expect(error).toBeInstanceOf(FillError);
    expect(error).toMatchObject({
      code: "unexpected_error",
      message: "未预期的运行时错误: getter boom",
      path: [],
      severity: "error",
    });
  });

  it("fill records circular_reference payload during runtime phase", () => {
    const input: Record<string, unknown> = { title: "Hello {{name}}" };
    input.self = input;

    const result = fill(input, { name: "Lin" });

    expect(result.issues).toContainEqual({
      code: "circular_reference",
      message: "检测到循环引用: self",
      path: ["self"],
      severity: "error",
    });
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

  it("mixed-token 字符串继续走直接替换路径", () => {
    const result = fill("prefix {{value}} suffix", { value: 42 });

    expect(result.value).toBe("prefix 42 suffix");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 缺失值沿用默认值与统计", () => {
    const result = fill("prefix {{value}} suffix", {}, { defaultValue: "N/A" });

    expect(result.value).toBe("prefix N/A suffix");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.replacedCount).toBe(1);
    expect(result.stats.warningCount).toBe(1);
  });

  it("mixed-token 缺失值未设置默认值时保持原样", () => {
    const result = fill("prefix {{value}} suffix", {});

    expect(result.value).toBe("prefix {{value}} suffix");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.skippedCount).toBe(1);
  });

  it("mixed-token 在 tags 场景中沿用共享字符串规则", () => {
    const result = fill(
      '<link href="/users/{{id}}">prefix {{value}} suffix</link>',
      { id: "u-1", value: 42 },
      {
        tags: {
          link: '<a href="{{attrs.href}}">{{children}}</a>',
        },
      },
    );

    expect(result.value).toBe('<a href="/users/u-1">prefix 42 suffix</a>');
    expect(result.stats.placeholderCount).toBe(3);
    expect(result.stats.replacedCount).toBe(3);
  });

  it("纯占位符进入 tags 子模板后继续按字符串规则渲染", () => {
    const result = fill(
      "<wrap>{{value}}</wrap>",
      { value: { id: 1 } },
      {
        tags: {
          wrap: "{{children}}",
        },
      },
    );

    expect(result.value).toEqual('{"id":1}');
  });

  it("mixed-token 单大括号仍跳过双大括号转义文本", () => {
    const result = fill(
      "literal {{name}} and {name}",
      { name: "Lin" },
      { format: "single_braces" },
    );

    expect(result.value).toBe("literal {{name}} and Lin");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符在缺失默认值时继续返回 fallback", () => {
    const result = fill("{{value}}", {}, { defaultValue: "N/A" });

    expect(result.value).toBe("N/A");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.replacedCount).toBe(1);
    expect(result.stats.warningCount).toBe(1);
  });

  it("顶层纯占位符缺失且无默认值时继续保持原样", () => {
    const result = fill("{{value}}", {});

    expect(result.value).toBe("{{value}}");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.skippedCount).toBe(1);
  });

  it("mixed-token 函数占位符继续复用字符串解析规则", () => {
    const result = fill(
      "prefix {{value}} suffix",
      {
        value: () => "ready",
      },
      { executeFunctions: true },
    );

    expect(result.value).toBe("prefix ready suffix");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符函数继续保留返回值类型", () => {
    const result = fill(
      "{{value}}",
      {
        value: () => ({ id: 1 }),
      },
      { executeFunctions: true },
    );

    expect(result.value).toEqual({ id: 1 });
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token function_error 继续保持原样并记录 skipped", () => {
    const result = fill(
      "prefix {{value}} suffix",
      {
        value: () => {
          throw new Error("boom");
        },
      },
      { executeFunctions: true },
    );

    expect(result.value).toBe("prefix {{value}} suffix");
    expect(result.issues.some((issue) => issue.code === "function_error")).toBe(true);
    expect(result.stats.skippedCount).toBe(1);
  });

  it("顶层纯占位符 function_error 继续保持原样并记录 skipped", () => {
    const result = fill(
      "{{value}}",
      {
        value: () => {
          throw new Error("boom");
        },
      },
      { executeFunctions: true },
    );

    expect(result.value).toBe("{{value}}");
    expect(result.issues.some((issue) => issue.code === "function_error")).toBe(true);
    expect(result.stats.skippedCount).toBe(1);
  });

  it("mixed-token undefined 在 treatUndefinedAsMissing 下继续报缺失", () => {
    const result = fill(
      "prefix {{value}} suffix",
      { value: undefined },
      { treatUndefinedAsMissing: true },
    );

    expect(result.value).toBe("prefix {{value}} suffix");
    expect(result.issues[0]?.code).toBe("missing_value");
    expect(result.stats.skippedCount).toBe(1);
  });

  it("顶层纯占位符 undefined 在 treatUndefinedAsMissing 下继续报缺失", () => {
    const result = fill("{{value}}", { value: undefined }, { treatUndefinedAsMissing: true });

    expect(result.value).toBe("{{value}}");
    expect(result.issues[0]?.code).toBe("missing_value");
    expect(result.stats.skippedCount).toBe(1);
  });

  it("mixed-token null 继续字符串化为 null", () => {
    const result = fill("prefix {{value}} suffix", { value: null });

    expect(result.value).toBe("prefix null suffix");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 对象值继续字符串化", () => {
    const result = fill("prefix {{value}} suffix", { value: { id: 1 } });

    expect(result.value).toBe('prefix {"id":1} suffix');
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符对象值继续保留引用", () => {
    const value = { id: 1 };
    const result = fill("{{value}}", { value });

    expect(result.value).toBe(value);
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 空 key 继续保持原样", () => {
    const result = fill("prefix {{   }} suffix", {});

    expect(result.value).toBe("prefix {{   }} suffix");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.skippedCount).toBe(1);
  });

  it("顶层纯占位符空 key 继续保持原样", () => {
    const result = fill("{{   }}", {});

    expect(result.value).toBe("{{   }}");
    expect(result.stats.placeholderCount).toBe(1);
    expect(result.stats.skippedCount).toBe(1);
  });

  it("mixed-token 默认值 null 继续输出字符串 null", () => {
    const result = fill("prefix {{value}} suffix", {}, { defaultValue: null });

    expect(result.value).toBe("prefix null suffix");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符默认值 null 继续输出字符串 null", () => {
    const result = fill("{{value}}", {}, { defaultValue: null });

    expect(result.value).toBe("null");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 默认值 false 继续字符串化", () => {
    const result = fill("prefix {{value}} suffix", {}, { defaultValue: false });

    expect(result.value).toBe("prefix false suffix");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符默认值 false 继续字符串化", () => {
    const result = fill("{{value}}", {}, { defaultValue: false });

    expect(result.value).toBe("false");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 函数未启用执行时继续保留原样", () => {
    const result = fill("prefix {{value}} suffix", { value: () => "ready" });

    expect(result.value).toBe("prefix {{value}} suffix");
    expect(result.stats.skippedCount).toBe(1);
  });

  it("顶层纯占位符函数未启用执行时继续保留原样", () => {
    const result = fill("{{value}}", { value: () => "ready" });

    expect(result.value).toBe("{{value}}");
    expect(result.stats.skippedCount).toBe(1);
  });

  it("mixed-token 支持 BigInt 字符串渲染", () => {
    const result = fill("prefix {{value}} suffix", { value: 12n });

    expect(result.value).toBe("prefix 12 suffix");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 支持 Symbol 字符串渲染", () => {
    const token = Symbol("token");
    const result = fill("prefix {{value}} suffix", { value: token });

    expect(result.value).toBe(`prefix ${String(token)} suffix`);
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符默认值为空字符串时继续返回空字符串", () => {
    const result = fill("{{value}}", {}, { defaultValue: "" });

    expect(result.value).toBe("");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 默认值为空字符串时继续拼接空串", () => {
    const result = fill("prefix {{value}} suffix", {}, { defaultValue: "" });

    expect(result.value).toBe("prefix  suffix");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符执行函数返回 undefined 时继续应用默认值", () => {
    const result = fill(
      "{{value}}",
      {
        value: () => undefined,
      },
      { executeFunctions: true, defaultValue: "N/A" },
    );

    expect(result.value).toBe("N/A");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 执行函数返回 undefined 时继续应用默认值", () => {
    const result = fill(
      "prefix {{value}} suffix",
      {
        value: () => undefined,
      },
      { executeFunctions: true, defaultValue: "N/A" },
    );

    expect(result.value).toBe("prefix N/A suffix");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符执行函数返回 null 时继续保留 null", () => {
    const result = fill(
      "{{value}}",
      {
        value: () => null,
      },
      { executeFunctions: true },
    );

    expect(result.value).toBeNull();
    expect(result.stats.replacedCount).toBe(1);
  });

  it("mixed-token 执行函数返回 null 时继续字符串化为 null", () => {
    const result = fill(
      "prefix {{value}} suffix",
      {
        value: () => null,
      },
      { executeFunctions: true },
    );

    expect(result.value).toBe("prefix null suffix");
    expect(result.stats.replacedCount).toBe(1);
  });

  it("顶层纯占位符 string 结果等于原始占位符时继续记 skipped", () => {
    const result = fill("{{value}}", { value: "{{value}}" });

    expect(result.value).toBe("{{value}}");
    expect(result.stats.skippedCount).toBe(1);
  });

  it("mixed-token string 结果等于原始占位符时继续记 skipped", () => {
    const result = fill("prefix {{value}} suffix", { value: "{{value}}" });

    expect(result.value).toBe("prefix {{value}} suffix");
    expect(result.stats.skippedCount).toBe(1);
  });

  it("顶层纯占位符仍计入 placeholderCount", () => {
    const result = fill("{{value}}", { value: 1 });

    expect(result.stats.placeholderCount).toBe(1);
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

  it("fill invalid values still throw before runtime issue collection", () => {
    expect(() => fill("{{name}}", null as never)).toThrow(FillError);
  });

  it("fill records circular_reference only as runtime traversal behavior", () => {
    const input: Record<string, unknown> = { title: "Hello {{name}}" };
    input.self = input;

    const result = fill(input, { name: "Lin" });

    expect(result.issues.some((issue) => issue.code === "circular_reference")).toBe(true);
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

  it("导出 fill 命名 API", () => {
    expect(typeof fill).toBe("function");
  });
});
