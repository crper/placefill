import { fill } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template = {
  body: "Hi {{customer.name}}，{{agent.name}} 已更新 {{deal.name}} 方案报价。",
  footer: {
    signature: "{{signature}}",
    replyWindow: "请在 {{replyWindow}}内回复。",
  },
};

const values = {
  customer: { name: "Lin" },
  agent: { name: "Ada" },
  deal: { name: "Enterprise" },
  signature: () => "Ada · 解决方案顾问",
  replyWindow: () => "24 小时",
};

const options = {
  executeFunctions: true,
};

export const example: ExampleCase = {
  id: "dynamic-signature-block",
  title: "动态签名块",
  summary: "通过同步函数值生成签名和回复时效",
  source: {
    template,
    values,
    options,
  },
  run() {
    return fill(template, values, options).value;
  },
};

if (isMainModule(import.meta.url)) {
  printExample(example);
}
