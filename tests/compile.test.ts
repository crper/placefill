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

  it("renderOptions 不能覆盖 compile options", () => {
    const compiled = compile("Hello {{name}}", { format: "double_braces" });
    const result = compiled.render({ name: "Lin" }, { format: "single_braces" } as never);

    expect(result.value).toBe("Hello Lin");
    expect(result.issues.some((issue) => issue.code === "invalid_options")).toBe(true);
  });

  it("compile 非法 compile options 直接抛 FillError", () => {
    expect(() => compile("x", { maxTagDepth: -1 })).toThrow(FillError);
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

  it("共享引用但非循环时不记录 circular_reference", () => {
    const shared = { title: "Hello {{name}}" };
    const input = { left: shared, right: shared };
    const result = compile(input).render({ name: "Lin" });

    expect(result.issues.some((issue) => issue.code === "circular_reference")).toBe(false);
  });

  it("对象循环引用在 compile 阶段记录 warning，render 阶段再补运行时 issue", () => {
    const input: Record<string, unknown> = { title: "Hello {{missing}}" };
    input.self = input;

    const result = compile(input).render({});

    expect(result.issues[0]?.code).toBe("circular_reference");
    expect(result.issues.at(-1)?.code).toBe("missing_value");
  });

  it("数组自引用时记录 circular_reference warning", () => {
    const input: unknown[] = ["Hello {{name}}"];
    input.push(input);

    const result = compile(input).render({ name: "Lin" });

    expect(result.issues.some((issue) => issue.code === "circular_reference")).toBe(true);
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

function compiledValue<T>(
  compiled: ReturnType<typeof compile<T>>,
  values: Record<string, unknown>,
) {
  return compiled.render(values as never).value;
}

function serializeResultMeta<T>(result: {
  ok: boolean;
  issues: Array<{ code: string; path: string[]; severity: string }>;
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
