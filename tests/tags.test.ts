import { describe, expect, it } from "vite-plus/test";
import { FillError, fill } from "../src/index.js";

describe("tags", () => {
  it("用空标签模板包裹 children", () => {
    const result = fill(
      "欢迎 <bold>{{name}}</bold>",
      { name: "Lin" },
      {
        tags: {
          bold: "<strong></strong>",
        },
      },
    );

    expect(result.value).toBe("欢迎 <strong>Lin</strong>");
  });

  it("支持带属性的标签", () => {
    const result = fill(
      '欢迎 <bold class="x">{{name}}</bold>',
      { name: "Lin" },
      {
        tags: {
          bold: "<strong></strong>",
        },
      },
    );

    expect(result.value).toBe("欢迎 <strong>Lin</strong>");
  });

  it("支持标签模板中的 {{children}} 和普通占位符", () => {
    const result = fill(
      "访问 <link>{{label}}</link>",
      {
        label: "文档",
        slug: "guide",
      },
      {
        tags: {
          link: '<a href="/{{slug}}">{{children}}</a>',
        },
      },
    );

    expect(result.value).toBe('访问 <a href="/guide">文档</a>');
  });

  it("缺失标签模板时保持原样且不告警", () => {
    const result = fill(
      "<missing>text</missing>",
      {},
      {
        tags: {
          bold: "<strong></strong>",
        },
      },
    );

    expect(result.value).toBe("<missing>text</missing>");
    expect(result.ok).toBe(true);
    expect(result.stats.warningCount).toBe(0);
    expect(result.issues).toHaveLength(0);
  });

  it("支持嵌套标签树", () => {
    const result = fill(
      "<outer><inner>x</inner></outer>",
      {},
      {
        tags: {
          outer: "<div>{{children}}</div>",
          inner: "<span>{{children}}</span>",
        },
      },
    );

    expect(result.value).toBe("<div><span>x</span></div>");
    expect(result.stats.warningCount).toBe(0);
    expect(result.issues).toHaveLength(0);
  });

  it("支持函数式标签模板", () => {
    const result = fill(
      '<badge level="high">{{name}}</badge>',
      { name: "Lin" },
      {
        tags: {
          badge: ({ attrs, children }) =>
            `<span class="badge badge-${attrs.level}">${children}</span>`,
        },
      },
    );

    expect(result.value).toBe('<span class="badge badge-high">Lin</span>');
    expect(result.stats.warningCount).toBe(0);
  });

  it("模板字符串支持 attrs 占位符", () => {
    const result = fill(
      '<link href="/docs">{{label}}</link>',
      { label: "文档" },
      {
        tags: {
          link: '<a href="{{attrs.href}}">{{children}}</a>',
        },
      },
    );

    expect(result.value).toBe('<a href="/docs">文档</a>');
  });

  it("支持自闭合标签模板", () => {
    const result = fill(
      '<badge level="high" />',
      {},
      {
        tags: {
          badge: '<span class="badge badge-{{attrs.level}}">{{children}}</span>',
        },
      },
    );

    expect(result.value).toBe('<span class="badge badge-high"></span>');
  });

  it("自闭合标签模板错误时回退原样并告警", () => {
    const result = fill(
      "<badge/>",
      {},
      {
        tags: {
          badge: "<span>{{text}}</span>",
        },
      },
    );

    expect(result.value).toBe("<badge/>");
    expect(result.stats.warningCount).toBe(1);
    expect(result.issues[0]?.code).toBe("invalid_tag_template");
  });

  it("函数式标签模板必须返回字符串", () => {
    const result = fill(
      "<badge>x</badge>",
      {},
      {
        tags: {
          badge: () => 123 as any,
        },
      },
    );

    expect(result.value).toBe("<badge>x</badge>");
    expect(result.stats.warningCount).toBe(1);
    expect(result.issues[0]?.code).toBe("invalid_tag_template");
  });

  it("未知外层标签保持原样，但继续替换内层已注册标签", () => {
    const result = fill(
      "<unknown><bold>{{name}}</bold></unknown>",
      { name: "Lin" },
      {
        tags: {
          bold: "<strong>{{children}}</strong>",
        },
      },
    );

    expect(result.value).toBe("<unknown><strong>Lin</strong></unknown>");
    expect(result.stats.warningCount).toBe(0);
    expect(result.issues).toHaveLength(0);
  });

  it("支持大写、点号和冒号标签名", () => {
    const result = fill(
      "<MyComp><ui.slot><x:label>{{name}}</x:label></ui.slot></MyComp>",
      { name: "Lin" },
      {
        tags: {
          MyComp: "<section>{{children}}</section>",
          "ui.slot": "<span>{{children}}</span>",
          "x:label": "<strong>{{children}}</strong>",
        },
      },
    );

    expect(result.value).toBe("<section><span><strong>Lin</strong></span></section>");
  });

  it("错配或未闭合标签时保持原样", () => {
    const result = fill(
      "<bold>{{name}}</b>",
      { name: "Lin" },
      {
        tags: {
          bold: "<strong>{{children}}</strong>",
        },
      },
    );

    expect(result.value).toBe("<bold>{{name}}</b>");
    expect(result.stats.warningCount).toBe(1);
    expect(result.issues[0]?.code).toBe("unsupported_nested_tags");
  });

  it("坏标签不会阻断同串其他占位符替换", () => {
    const result = fill(
      "Hi {{name}} <bold>x</b> Count={{count}}",
      { count: 2, name: "Lin" },
      {
        tags: {
          bold: "<strong>{{children}}</strong>",
        },
      },
    );

    expect(result.value).toBe("Hi Lin <bold>x</b> Count=2");
    expect(result.stats.warningCount).toBe(1);
    expect(result.issues[0]?.code).toBe("unsupported_nested_tags");
  });

  it("非法标签模板返回 warning", () => {
    const result = fill(
      "<badge>x</badge>",
      {},
      {
        tags: {
          badge: '<span class="badge">{{text}}</span>',
        },
      },
    );

    expect(result.value).toBe("<badge>x</badge>");
    expect(result.stats.warningCount).toBe(1);
    expect(result.issues[0]?.code).toBe("invalid_tag_template");
  });

  it("标签嵌套过深时返回错误", () => {
    const depth = 101;
    const text = `${"<a>".repeat(depth)}x${"</a>".repeat(depth)}`;

    const result = fill(text, {}, { tags: { a: "<span>{{children}}</span>" } });

    expect(result.ok).toBe(false);
    expect(result.value).toBe(text);
    expect(result.issues[0]?.code).toBe("max_depth_exceeded");
  });

  it("maxTagDepth 不允许负数", () => {
    expect(() =>
      fill("<a>x</a>", {}, { tags: { a: "<span>{{children}}</span>" }, maxTagDepth: -1 }),
    ).toThrow(FillError);
  });

  it("maxTagDepth 小数会向下取整", () => {
    const text = "<a><a>x</a></a>";
    const result = fill(text, {}, { tags: { a: "<span>{{children}}</span>" }, maxTagDepth: 1.9 });

    expect(result.value).toBe(text);
    expect(result.issues[0]?.code).toBe("max_depth_exceeded");
  });
});
