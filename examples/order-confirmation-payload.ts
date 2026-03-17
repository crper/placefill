import { fill } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template = {
  channel: "push",
  title: "订单 {{order.id}} 已支付",
  summary: "{{user.name}}，你的 {{order.items.0.name}} 等 {{order.itemCount}} 件商品已支付成功",
  items: ["{{order.items.0.name}}", "{{order.items.1.name}}"],
  actions: {
    viewOrder: "/orders/{{order.id}}",
    contactSupport: "/support/{{store.supportQueueId}}",
  },
  meta: {
    storeName: "{{store.name}}",
    amountLabel: "{{payment.currency}} {{payment.amount}}",
  },
};

const values = {
  user: { name: "Lin" },
  order: {
    id: "ORD-2026-001",
    itemCount: 2,
    items: [{ name: "AirPods Pro 保护壳" }, { name: "35W 双 USB-C 充电器" }],
  },
  store: {
    name: "上海前滩店",
    supportQueueId: "q-payments",
  },
  payment: {
    currency: "CNY",
    amount: 699,
  },
};

export const example: ExampleCase = {
  id: "order-confirmation-payload",
  title: "订单确认 Payload",
  summary: "订单支付成功后发送给通知中心的结构化 payload",
  source: {
    template,
    values,
  },
  run() {
    return fill(template, values).value;
  },
};

if (isMainModule(import.meta.url)) {
  printExample(example);
}
