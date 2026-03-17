import { beforeEach, describe, expect, it } from "vite-plus/test";
import { compile, FillError, fill } from "../src/index.js";
import {
  getCompileStringTemplateCallCountForTest,
  resetCompileStringTemplateCallCountForTest,
} from "../src/core/compile-template.js";
import {
  getParseTagTemplateCallCountForTest,
  resetParseTagTemplateCallCountForTest,
} from "../src/core/process-tags.js";
import { resetTemplateCachesForTest } from "../src/core/template-cache.js";

beforeEach(() => {
  resetTemplateCachesForTest();
  resetCompileStringTemplateCallCountForTest();
  resetParseTagTemplateCallCountForTest();
});

describe("compile", () => {
  it("暴露 compile().render()", () => {
    const compiled = compile("Hello {{name}}");

    expect(typeof compiled.render).toBe("function");
    expect(compiled.render({ name: "Lin" }).value).toBe("Hello Lin");
  });

  it("compile 保持 double_braces 对非路径风格 key 的兼容性", () => {
    const compiled = compile("{{full name}}|{{user:name}}|{{用户}}");

    const result = compiled.render({
      "full name": "Lin",
      "user:name": "u:1",
      用户: "小林",
    });

    expect(result.ok).toBe(true);
    expect(result.value).toBe("Lin|u:1|小林");
    expect(result.stats.placeholderCount).toBe(3);
  });

  it("compile 对纯占位符与 mixed-token 顶层字符串保持预期行为", () => {
    expect(compile("{{value}}").render({ value: { id: 1 } }).value).toEqual({ id: 1 });
    expect(compile("prefix {{value}} suffix").render({ value: 42 }).value).toBe("prefix 42 suffix");
  });

  it("renderOptions 不能覆盖 compile options", () => {
    const compiled = compile("Hello {{name}}", { format: "double_braces" });
    const result = compiled.render({ name: "Lin" }, { format: "single_braces" } as never);

    expect(result.value).toBe("Hello Lin");
    expect(result.issues.some((issue) => issue.code === "invalid_options")).toBe(true);
  });

  it("compile 非法 compile options 直接抛 FillError", () => {
    expect(() => compile("x", { maxTagDepth: -1 })).toThrow(FillError);
  });

  it("compile-time invalid options still throw immediately", () => {
    expect(() => compile("{{name}}", { format: "nope" as never })).toThrow(FillError);
  });

  it("fill 非法 cacheKey 直接抛 FillError", () => {
    expect(() => fill("Hello {{name}}", { name: "Lin" }, { cacheKey: 123 as never })).toThrow(
      FillError,
    );
  });

  it("render 非法 render options 直接抛 FillError", () => {
    const compiled = compile("Hello {{name}}");

    expect(() => compiled.render({ name: "Lin" }, { maxDepth: -1 })).toThrow(FillError);
  });

  it("compile 对字符串节点是快照", () => {
    const input = { title: "Hello {{name}}" };
    const compiled = compile(input);

    input.title = "Mutated";

    expect(compiled.render({ name: "Lin" }).value).toEqual({ title: "Hello Lin" });
  });

  it("compile 与 fill 在无标签对象模板上结果一致", () => {
    const input = {
      title: "Hello {{name}}",
      nested: ["{{count}}"],
    };
    const values = { count: 2, name: "Lin" };

    expect(compiledValue(compile(input), values)).toEqual(fill(input, values).value);
  });

  it("compile().render() 与 fill 的 ok、issues、stats 保持一致", () => {
    const input = {
      cta: '<link href="/users/{{user.id}}">{{missing}}</link>',
      title: "Hello {{user.name}}",
    };
    const values = {
      user: {
        id: "u-1",
        name: "Lin",
      },
    };
    const fillResult = fill(input, values, {
      defaultValue: "Guest",
      tags: {
        link: '<a href="{{attrs.href}}">{{children}}</a>',
      },
    });
    const compiledResult = compile(input, {
      tags: {
        link: '<a href="{{attrs.href}}">{{children}}</a>',
      },
    }).render(values, { defaultValue: "Guest" });

    expect(serializeResultMeta(compiledResult)).toEqual(serializeResultMeta(fillResult));
  });

  it("compile().render() 对 maxDepth 的行为与 fill 保持一致", () => {
    const input = {
      nested: {
        value: "{{name}}",
      },
    };
    const values = { name: "Lin" };

    const fillResult = fill(input, values, { maxDepth: 0 });
    const compiledResult = compile(input).render(values, { maxDepth: 0 });

    expect(serializeResultMeta(compiledResult)).toEqual(serializeResultMeta(fillResult));
  });

  it("compile render converts outer getter throws into unexpected_error", () => {
    const input = { title: "Hello {{user.name}}" };
    const values = {
      user: {},
    } as Record<string, unknown>;
    Object.defineProperty(values.user, "name", {
      enumerable: true,
      get() {
        throw new Error("getter boom");
      },
    });

    const result = compile(input).render(values as never);

    expect(result.ok).toBe(false);
    expect(result.value).toEqual(input);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({
      code: "unexpected_error",
      message: "未预期的运行时错误: getter boom",
      path: [],
      severity: "error",
    });
  });

  it("compile render 在 onError 为 throw 时将 outer runtime boundary 错误抛为 FillError", () => {
    const input = { title: "Hello {{user.name}}" };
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
      compile(input).render(values as never, { onError: "throw" }),
    );

    expect(error).toBeInstanceOf(FillError);
    expect(error).toMatchObject({
      code: "unexpected_error",
      message: "未预期的运行时错误: getter boom",
      path: [],
      severity: "error",
    });
  });

  it("共享引用但非循环时不记录 circular_reference", () => {
    const shared = { title: "Hello {{name}}" };
    const input = { left: shared, right: shared };
    const result = compile(input).render({ name: "Lin" });

    expect(result.issues.some((issue) => issue.code === "circular_reference")).toBe(false);
  });

  it("compile records circular_reference during compile phase", () => {
    const input: Record<string, unknown> = { title: "Hello {{name}}" };
    input.self = input;

    const compiled = compile(input);

    expect(compiled.issues).toContainEqual({
      code: "circular_reference",
      message: "编译阶段检测到循环引用: self",
      path: ["self"],
      severity: "warning",
    });
  });

  it("对象循环引用在 compile 阶段记录 warning，render 阶段再补运行时 issue", () => {
    const input: Record<string, unknown> = { title: "Hello {{missing}}" };
    input.self = input;

    const result = compile(input).render({});
    const issueCodes = result.issues.map((issue) => issue.code);

    expect(issueCodes).toContain("circular_reference");
    expect(issueCodes).toContain("missing_value");
  });

  it("数组自引用时记录 circular_reference warning", () => {
    const input: unknown[] = ["Hello {{name}}"];
    input.push(input);

    const result = compile(input).render({ name: "Lin" });

    expect(result.issues.some((issue) => issue.code === "circular_reference")).toBe(true);
  });

  it("compile render keeps function execution failures as function_error", () => {
    const compiled = compile("{{boom}}");
    const result = compiled.render(
      {
        boom: () => {
          throw new Error("boom");
        },
      },
      { executeFunctions: true },
    );

    expect(result.issues.some((issue) => issue.code === "function_error")).toBe(true);
  });

  it("默认 cacheSize 会缓存字符串模板，cacheSize 为 0 时禁用缓存", () => {
    fill("Hello {{name}}", { name: "Lin" });
    fill("Hello {{name}}", { name: "Qin" });
    fill("Hello {{name}}", { name: "Zed" }, { cacheSize: 0 });

    expect(getCompileStringTemplateCallCountForTest()).toBe(2);
  });

  it("不同 compile options 使用不同缓存 key", () => {
    fill("Hello {{name}}", { name: "Lin" });
    fill("Hello {name}", { name: "Lin" }, { format: "single_braces" });

    expect(getCompileStringTemplateCallCountForTest()).toBe(2);
  });

  it("相同标签集合在不同插入顺序下复用同一个共享缓存 key", () => {
    const template = "<a>{{name}}</a>";

    expect(
      fill(
        template,
        { name: "Lin" },
        {
          tags: {
            a: "<em>{{children}}</em>",
            b: "<strong>{{children}}</strong>",
          },
        },
      ).value,
    ).toBe("<em>Lin</em>");
    expect(
      fill(
        template,
        { name: "Qin" },
        {
          tags: {
            b: "<strong>{{children}}</strong>",
            a: "<em>{{children}}</em>",
          },
        },
      ).value,
    ).toBe("<em>Qin</em>");

    expect(getCompileStringTemplateCallCountForTest()).toBe(1);
  });

  it("标签模板含 | 与 = 时不会与其他标签组合发生缓存碰撞", () => {
    const template = "<a>{{name}}</a>";

    expect(
      fill(
        template,
        { name: "Lin" },
        {
          tags: {
            a: "<em>{{children}}</em>|b=<i></i>",
          },
        },
      ).value,
    ).toBe("<em>Lin</em>|b=<i></i>");
    expect(
      fill(
        template,
        { name: "Qin" },
        {
          tags: {
            a: "<em>{{children}}</em>",
            b: "<i></i>",
          },
        },
      ).value,
    ).toBe("<em>Qin</em>");

    expect(getCompileStringTemplateCallCountForTest()).toBe(2);
  });

  it("标签名含 | 与 = 时不会与其他标签组合发生缓存碰撞", () => {
    const template = "<a>{{name}}</a>";

    expect(
      fill(
        template,
        { name: "Lin" },
        {
          tags: {
            a: "<strong>{{children}}</strong>",
            "b|c=d": "<u></u>",
          },
        },
      ).value,
    ).toBe("<strong>Lin</strong>");
    expect(
      fill(
        template,
        { name: "Qin" },
        {
          tags: {
            a: "<strong>{{children}}</strong>|b",
            c: "d=<u></u>",
          },
        },
      ).value,
    ).toBe("<strong>Qin</strong>|b");

    expect(getCompileStringTemplateCallCountForTest()).toBe(2);
  });

  it("函数标签未提供 cacheKey 时跳过缓存，提供后允许命中缓存", () => {
    fill(
      "<x>{{name}}</x>",
      { name: "Lin" },
      {
        tags: { x: ({ children }) => children },
      },
    );
    fill(
      "<x>{{name}}</x>",
      { name: "Qin" },
      {
        tags: { x: ({ children }) => children },
      },
    );
    expect(getCompileStringTemplateCallCountForTest()).toBe(2);

    resetCompileStringTemplateCallCountForTest();

    const options = {
      cacheKey: "tag-v1",
      tags: { x: ({ children }: { children: string }) => children },
    };

    fill("<x>{{name}}</x>", { name: "Lin" }, options);
    fill("<x>{{name}}</x>", { name: "Qin" }, options);

    expect(getCompileStringTemplateCallCountForTest()).toBe(1);
  });

  it("显式 cacheKey 不会掩盖 string tags 的模板差异", () => {
    const template = "<x><a>{{name}}</a></x>";

    expect(
      fill(
        template,
        { name: "Lin" },
        {
          cacheKey: "tag-v1",
          tags: {
            a: "<em>{{children}}</em>",
            x: ({ children }: { children: string }) => children,
          },
        },
      ).value,
    ).toBe("<em>Lin</em>");
    expect(
      fill(
        template,
        { name: "Qin" },
        {
          cacheKey: "tag-v1",
          tags: {
            a: "<strong>{{children}}</strong>",
            x: ({ children }: { children: string }) => children,
          },
        },
      ).value,
    ).toBe("<strong>Qin</strong>");

    expect(getCompileStringTemplateCallCountForTest()).toBe(2);
  });

  it("cacheSize 为 1 时淘汰最旧模板", () => {
    fill("A {{name}}", { name: "Lin" }, { cacheSize: 1 });
    fill("B {{name}}", { name: "Lin" }, { cacheSize: 1 });
    fill("A {{name}}", { name: "Qin" }, { cacheSize: 1 });

    expect(getCompileStringTemplateCallCountForTest()).toBe(3);
  });

  it("compile 对带标签模板只在编译阶段解析一次标签结构", () => {
    const compiled = compile("<link>{{label}}</link>", {
      tags: {
        link: '<a href="/docs">{{children}}</a>',
      },
    });

    expect(getParseTagTemplateCallCountForTest()).toBe(1);

    resetParseTagTemplateCallCountForTest();

    compiled.render({ label: "文档" });
    compiled.render({ label: "指南" });

    expect(getParseTagTemplateCallCountForTest()).toBe(0);
  });

  it("compile 的 percent 格式跳过普通百分号文本", () => {
    const compiled = compile("Save 20% now %name%", { format: "percent" });

    const result = compiled.render({ name: "Lin" });

    expect(result.value).toBe("Save 20% now Lin");
    expect(result.ok).toBe(true);
    expect(result.stats.placeholderCount).toBe(1);
  });
});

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

function compiledValue<T>(
  compiled: ReturnType<typeof compile<T>>,
  values: Record<string, unknown>,
) {
  return compiled.render(values as never).value;
}

function serializeResultMeta<T>(result: {
  ok: boolean;
  issues: Array<{ code: string; message: string; path: string[]; severity: string }>;
  stats: {
    errorCount: number;
    maxDepth: number;
    placeholderCount: number;
    replacedCount: number;
    skippedCount: number;
    warningCount: number;
  };
  value: T;
}) {
  return {
    ok: result.ok,
    issues: result.issues.map((issue) => ({
      code: issue.code,
      message: issue.message,
      path: issue.path,
      severity: issue.severity,
    })),
    stats: {
      errorCount: result.stats.errorCount,
      maxDepth: result.stats.maxDepth,
      placeholderCount: result.stats.placeholderCount,
      replacedCount: result.stats.replacedCount,
      skippedCount: result.stats.skippedCount,
      warningCount: result.stats.warningCount,
    },
    value: result.value,
  };
}
