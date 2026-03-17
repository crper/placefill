import { bench, describe } from "vite-plus/test";
import { compile, fill } from "../../src/index.js";
import { splitFillOptions } from "../../src/core/normalize-options.js";
import { resetTemplateCachesForTest } from "../../src/core/template-cache.js";
import {
  microBenchScenarios,
  oneShotBenchScenarios,
  repeatBenchScenarios,
  type MicroBenchScenario,
  type OneShotBenchScenario,
  type RepeatBenchScenario,
} from "./scenarios.js";

const MICRO_BENCH_OPTIONS = {
  iterations: 120,
  time: 1000,
  warmupIterations: 24,
  warmupTime: 250,
} as const;

const REALISTIC_BENCH_OPTIONS = {
  iterations: 160,
  time: 1500,
  warmupIterations: 32,
  warmupTime: 400,
} as const;

describe("placefill benchmarks", () => {
  let sink: unknown;

  describe("layer: micro", () => {
    for (const scenario of microBenchScenarios) {
      registerMicroBench(scenario, (value) => {
        sink = value;
      });
    }
  });

  describe("layer: realistic one-shot", () => {
    for (const scenario of oneShotBenchScenarios) {
      registerOneShotBench(scenario, (value) => {
        sink = value;
      });
    }
  });

  describe("layer: realistic repeat", () => {
    for (const scenario of repeatBenchScenarios) {
      registerRepeatBench(scenario, (value) => {
        sink = value;
      });
    }
  });

  void sink;
});

function registerMicroBench(scenario: MicroBenchScenario, onValue: (value: unknown) => void): void {
  describe(`${scenario.id} · ${scenario.title}`, () => {
    const prepared = prepareOptions(scenario.options);

    if (typeof scenario.template === "string") {
      const compiled = compile(scenario.template, prepared.compileOptions);

      bench(
        "micro.fill.no-cache",
        () => {
          onValue(fill(scenario.template, scenario.values, prepared.noCacheFillOptions).value);
        },
        MICRO_BENCH_OPTIONS,
      );

      bench(
        "micro.fill.shared-cache",
        createResetOnceRunner(() => {
          onValue(fill(scenario.template, scenario.values, prepared.sharedFillOptions).value);
        }),
        MICRO_BENCH_OPTIONS,
      );

      bench(
        "micro.render.warm",
        () => {
          onValue(compiled.render(scenario.values, prepared.renderOptions).value);
        },
        MICRO_BENCH_OPTIONS,
      );

      bench(
        "micro.compile.only",
        () => {
          onValue(compile(scenario.template, prepared.compileOptions));
        },
        MICRO_BENCH_OPTIONS,
      );

      return;
    }

    const compiled = compile(scenario.template, prepared.compileOptions);

    bench(
      "micro.fill.no-cache",
      () => {
        onValue(fill(scenario.template, scenario.values, prepared.noCacheFillOptions).value);
      },
      MICRO_BENCH_OPTIONS,
    );

    bench(
      "micro.render.warm",
      () => {
        onValue(compiled.render(scenario.values, prepared.renderOptions).value);
      },
      MICRO_BENCH_OPTIONS,
    );

    bench(
      "micro.compile.only",
      () => {
        onValue(compile(scenario.template, prepared.compileOptions));
      },
      MICRO_BENCH_OPTIONS,
    );
  });
}

function registerOneShotBench(
  scenario: OneShotBenchScenario,
  onValue: (value: unknown) => void,
): void {
  describe(`${scenario.id} · ${scenario.title}`, () => {
    const variants = scenario.variants.map((variant) => ({
      ...variant,
      prepared: prepareOptions(variant.options),
    }));
    const fillNext = createRoundRobin(variants);
    const compileNext = createRoundRobin(variants);
    const compileAndRenderNext = createRoundRobin(variants);

    bench(
      "one-shot.fill.no-cache",
      () => {
        const variant = fillNext();
        onValue(fill(variant.template, variant.values, variant.prepared.noCacheFillOptions).value);
      },
      REALISTIC_BENCH_OPTIONS,
    );

    bench(
      "one-shot.compile.only",
      () => {
        const variant = compileNext();
        onValue(compile(variant.template, variant.prepared.compileOptions));
      },
      REALISTIC_BENCH_OPTIONS,
    );

    bench(
      "one-shot.compile+render",
      () => {
        const variant = compileAndRenderNext();
        const compiled = compile(variant.template, variant.prepared.compileOptions);
        onValue(compiled.render(variant.values, variant.prepared.renderOptions).value);
      },
      REALISTIC_BENCH_OPTIONS,
    );
  });
}

function registerRepeatBench(
  scenario: RepeatBenchScenario,
  onValue: (value: unknown) => void,
): void {
  describe(`${scenario.id} · ${scenario.title}`, () => {
    const prepared = prepareOptions(scenario.options);
    const compiled = compile(scenario.template, prepared.compileOptions);
    const fillNext = createRoundRobin(scenario.valueCases);
    const renderNext = createRoundRobin(scenario.valueCases);

    if (typeof scenario.template === "string") {
      const sharedNext = createRoundRobin(scenario.valueCases);

      bench(
        "repeat.fill.no-cache",
        () => {
          const valueCase = fillNext();
          onValue(fill(scenario.template, valueCase.values, prepared.noCacheFillOptions).value);
        },
        REALISTIC_BENCH_OPTIONS,
      );

      bench(
        "repeat.fill.shared-cache",
        createResetOnceRunner(() => {
          const valueCase = sharedNext();
          onValue(fill(scenario.template, valueCase.values, prepared.sharedFillOptions).value);
        }),
        REALISTIC_BENCH_OPTIONS,
      );

      bench(
        "repeat.render.warm",
        () => {
          const valueCase = renderNext();
          onValue(compiled.render(valueCase.values, prepared.renderOptions).value);
        },
        REALISTIC_BENCH_OPTIONS,
      );

      bench(
        "repeat.compile.only",
        () => {
          onValue(compile(scenario.template, prepared.compileOptions));
        },
        REALISTIC_BENCH_OPTIONS,
      );

      return;
    }

    bench(
      "repeat.fill.no-cache",
      () => {
        const valueCase = fillNext();
        onValue(fill(scenario.template, valueCase.values, prepared.noCacheFillOptions).value);
      },
      REALISTIC_BENCH_OPTIONS,
    );

    bench(
      "repeat.render.warm",
      () => {
        const valueCase = renderNext();
        onValue(compiled.render(valueCase.values, prepared.renderOptions).value);
      },
      REALISTIC_BENCH_OPTIONS,
    );

    bench(
      "repeat.compile.only",
      () => {
        onValue(compile(scenario.template, prepared.compileOptions));
      },
      REALISTIC_BENCH_OPTIONS,
    );
  });
}

function prepareOptions(options: Parameters<typeof splitFillOptions>[0]) {
  const { compileOptions, renderOptions } = splitFillOptions(options);

  return {
    compileOptions,
    noCacheFillOptions: options ? { ...options, cacheSize: 0 } : { cacheSize: 0 },
    renderOptions,
    sharedFillOptions: options,
  };
}

function createRoundRobin<T>(items: readonly T[]) {
  let index = 0;

  return () => {
    const next = items[index % items.length]!;
    index++;
    return next;
  };
}

function createResetOnceRunner(run: () => void) {
  let initialized = false;

  return () => {
    if (!initialized) {
      resetTemplateCachesForTest();
      initialized = true;
    }

    run();
  };
}
