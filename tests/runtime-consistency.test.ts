import { describe, expect, it } from "vite-plus/test";
import { compile, fill } from "../src/index.js";

type SerializableMeta<T> = {
  ok: boolean;
  value: T;
  issues: Array<{ code: string; message: string; path: string[]; severity: string }>;
  stats: {
    errorCount: number;
    maxDepth: number;
    placeholderCount: number;
    replacedCount: number;
    skippedCount: number;
    warningCount: number;
  };
};

function serializeMeta<T>(result: SerializableMeta<T>) {
  return {
    ok: result.ok,
    value: result.value,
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
  };
}

describe("runtime consistency", () => {
  it("keeps nested object traversal aligned across placeholder formats", () => {
    const cases = [
      {
        input: { title: "Hello {{user.name}}", nested: ["{{user.role}}"] },
        options: { format: "double_braces" as const },
      },
      {
        input: { title: "Hello {user.name}", nested: ["{user.role}"] },
        options: { format: "single_braces" as const },
      },
      {
        input: { title: "Hello ${user.name}", nested: ["${user.role}"] },
        options: { format: "dollar_braces" as const },
      },
      {
        input: { title: "Hello %user.name%", nested: ["%user.role%"] },
        options: { format: "percent" as const },
      },
    ];
    const values = { user: { name: "Lin", role: "admin" } };

    for (const entry of cases) {
      const fillResult = fill(entry.input, values, entry.options);
      const compileResult = compile(entry.input, entry.options).render(values);

      expect(serializeMeta(compileResult)).toEqual(serializeMeta(fillResult));
    }
  });

  it("keeps top-level string behavior aligned as a smoke check", () => {
    const values = { user: { name: "Lin" } };

    expect(serializeMeta(compile("Hello {{user.name}}").render(values))).toEqual(
      serializeMeta(fill("Hello {{user.name}}", values)),
    );
  });

  it("keeps pure placeholder string behavior aligned", () => {
    const values = { value: { id: 1, label: "demo" } };

    expect(serializeMeta(compile("{{value}}").render(values))).toEqual(
      serializeMeta(fill("{{value}}", values)),
    );
  });

  it("keeps mixed-token string behavior aligned", () => {
    const values = { value: 42 };

    expect(serializeMeta(compile("prefix {{value}} suffix").render(values))).toEqual(
      serializeMeta(fill("prefix {{value}} suffix", values)),
    );
  });

  it("keeps nested pure-placeholder values aligned", () => {
    const input = { payload: "{{value}}" };
    const values = { value: { id: 1, label: "demo" } };

    expect(serializeMeta(compile(input).render(values))).toEqual(
      serializeMeta(fill(input, values)),
    );
  });

  it("keeps nested tag template rendering aligned", () => {
    const input = { body: '<link href="/users/{{user.id}}">{{user.name}}</link>' };
    const options = {
      tags: {
        link: '<a href="{{attrs.href}}">{{children}}</a>',
      },
    };
    const values = { user: { id: "u-1", name: "Lin" } };

    expect(serializeMeta(compile(input, options).render(values))).toEqual(
      serializeMeta(fill(input, values, options)),
    );
  });

  it("keeps defaultValue and warning severity aligned", () => {
    const input = { title: "Hello {{missing}}" };
    const options = { defaultValue: "Guest" };

    expect(serializeMeta(compile(input).render({}, options))).toEqual(
      serializeMeta(fill(input, {}, options)),
    );
  });

  it("keeps treatUndefinedAsMissing aligned", () => {
    const input = { title: "Hello {{user.name}}" };
    const values = { user: { name: undefined } };
    const options = { treatUndefinedAsMissing: true };

    expect(serializeMeta(compile(input).render(values, options))).toEqual(
      serializeMeta(fill(input, values, options)),
    );
  });

  it("keeps missing_value issue payload aligned", () => {
    const input = { title: "Hello {{user.name}}" };
    const values = {};

    expect(serializeMeta(compile(input).render(values))).toEqual(
      serializeMeta(fill(input, values)),
    );
  });

  it("keeps outer runtime boundary unexpected_error aligned for getter throws", () => {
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

    expect(serializeMeta(compile(input).render(values as never))).toEqual(
      serializeMeta(fill(input, values as never)),
    );
  });

  it("keeps function_error value, issues, and stats aligned", () => {
    const input = { title: "Hello {{name}}" };
    const values = {
      user: "Lin",
      name: () => {
        throw new Error("boom");
      },
    };
    const options = { executeFunctions: true };

    expect(serializeMeta(compile(input).render(values as never, options))).toEqual(
      serializeMeta(fill(input, values as never, options)),
    );
  });

  it("keeps maxDepth aligned", () => {
    const input = { nested: { value: "{{name}}" } };
    const values = { name: "Lin" };
    const options = { maxDepth: 0 };

    expect(serializeMeta(compile(input).render(values, options))).toEqual(
      serializeMeta(fill(input, values, options)),
    );
  });

  it("keeps repeated render output aligned with repeated fill for string tags", () => {
    const input = { body: '<link href="/users/{{user.id}}">{{user.name}}</link>' };
    const options = {
      tags: {
        link: '<a href="{{attrs.href}}">{{children}}</a>',
      },
    };
    const compiled = compile(input, options);

    expect(serializeMeta(compiled.render({ user: { id: "u-1", name: "Lin" } }))).toEqual(
      serializeMeta(fill(input, { user: { id: "u-1", name: "Lin" } }, options)),
    );
    expect(serializeMeta(compiled.render({ user: { id: "u-2", name: "Qin" } }))).toEqual(
      serializeMeta(fill(input, { user: { id: "u-2", name: "Qin" } }, options)),
    );
  });

  it("keeps repeated render output aligned with repeated fill for object payloads", () => {
    const input = {
      title: "Hello {{user.name}}",
      items: ["{{items.0}}", "{{items.1}}"],
    };
    const compiled = compile(input);

    expect(serializeMeta(compiled.render({ user: { name: "Lin" }, items: ["A", "B"] }))).toEqual(
      serializeMeta(fill(input, { user: { name: "Lin" }, items: ["A", "B"] })),
    );
    expect(serializeMeta(compiled.render({ user: { name: "Qin" }, items: ["C", "D"] }))).toEqual(
      serializeMeta(fill(input, { user: { name: "Qin" }, items: ["C", "D"] })),
    );
  });
});
