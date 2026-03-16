import { compile } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template = {
  title: "{{product.name}}",
  priceLabel: "{{pricing.currency}} {{pricing.amount}}",
  featured: "{{product.featured}}",
  inventory: "{{inventory.available}}",
  gallery: ["{{product.images.0}}", "{{product.images.1}}"],
  cta: {
    href: "/products/{{product.slug}}",
    label: "{{cta.label}}",
  },
};

const values = {
  cta: { label: "立即购买" },
  pricing: {
    currency: "CNY",
    amount: 899,
  },
  inventory: {
    available: 18,
  },
  product: {
    name: "USB-C 扩展坞",
    slug: "usb-c-dock",
    featured: true,
    images: ["/img/dock-front.png", "/img/dock-back.png"],
  },
};

const compiled = compile(template);

export const example: ExampleCase = {
  id: "product-card-schema",
  title: "商品卡片对象模板",
  summary: "对象模板编译后渲染，保留布尔值和数字类型",
  source: {
    template,
    values,
  },
  run() {
    return compiled.render(values).value;
  },
};

if (isMainModule(import.meta.url)) {
  printExample(example);
}
