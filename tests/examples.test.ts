import { describe, expect, it } from "vite-plus/test";
import { examples } from "../examples/registry.js";
import { renderExample } from "../examples/_shared.js";

describe("examples registry", () => {
  it("按业务顺序注册全部示例", () => {
    expect(examples.map((example) => example.id)).toEqual([
      "order-confirmation-payload",
      "shipment-status-rich-text",
      "single-braces-notification",
      "campaign-banner-i18n",
      "support-ticket-summary",
      "cms-article-fragment",
      "product-card-schema",
      "invoice-reminder-email",
      "onboarding-checklist-message",
      "unknown-tag-passthrough",
      "dynamic-signature-block",
    ]);
  });
});

describe("examples output", () => {
  it("统一渲染输入源和结果段落", () => {
    const output = renderExample(findExample("order-confirmation-payload"));

    expect(output).toContain("输入源");
    expect(output).toContain("结果");
    expect(output).toContain("template:");
    expect(output).toContain("values:");
    expect(output).toContain("订单确认 Payload");
    expect(output).toContain("/orders/ORD-2026-001");
  });

  it("多次渲染示例逐条展示 cases 和结果", () => {
    const output = renderExample(findExample("campaign-banner-i18n"));

    expect(output).toContain("cases:");
    expect(output).toContain("1. 新客首单");
    expect(output).toContain("2. 老客复购");
    expect(output).toContain("3. 沉默用户召回");
    expect(output).toContain('<section data-tone="promo">');
    expect(output).toContain('<section data-tone="loyalty">');
    expect(output).toContain('<section data-tone="revive">');
  });
});

describe("examples scenarios", () => {
  it("生成订单确认 payload", () => {
    expect(findExample("order-confirmation-payload").run()).toEqual({
      actions: {
        contactSupport: "/support/q-payments",
        viewOrder: "/orders/ORD-2026-001",
      },
      channel: "push",
      items: ["AirPods Pro 保护壳", "35W 双 USB-C 充电器"],
      meta: {
        amountLabel: "CNY 699",
        storeName: "上海前滩店",
      },
      summary: "Lin，你的 AirPods Pro 保护壳 等 2 件商品已支付成功",
      title: "订单 ORD-2026-001 已支付",
    });
  });

  it("生成物流富文本通知", () => {
    expect(findExample("shipment-status-rich-text").run()).toBe(
      'Hi <strong>Lin</strong>，包裹 <a href="/shipments/SH-7788">SH-7788</a> 已由 <span data-carrier="sf">顺丰速运</span> 揽收，预计 <time>今晚 21:00 前</time> 送达。',
    );
  });

  it("使用 single_braces 格式渲染通知对象", () => {
    expect(findExample("single-braces-notification").run()).toEqual({
      cta: {
        href: "/workspaces/northstar/alerts/ALT-9",
        label: "查看 3 条告警",
      },
      header: "Hello Lin",
      summary: "状态 warning · owner Ada",
    });
  });

  it("编译营销横幅并多次渲染", () => {
    expect(findExample("campaign-banner-i18n").run()).toEqual([
      {
        label: "新客首单",
        value:
          '<section data-tone="promo"><h2>首单免邮</h2><p>Hi Lin，你有 1 张免邮券可领取。</p><a href="/campaigns/NEW-01" class="cta">立即领取</a></section>',
      },
      {
        label: "老客复购",
        value:
          '<section data-tone="loyalty"><h2>老客专享满减</h2><p>Hi Ada，你有 2 张满减券可领取。</p><a href="/campaigns/LOYAL-02" class="cta">去看看</a></section>',
      },
      {
        label: "沉默用户召回",
        value:
          '<section data-tone="revive"><h2>回来逛逛</h2><p>Hi Qin，你有 8 折回归礼可领取。</p><a href="/campaigns/REVIVE-03" class="cta">查看礼遇</a></section>',
      },
    ]);
  });

  it("生成客服工单摘要 payload", () => {
    expect(findExample("support-ticket-summary").run()).toEqual({
      actions: {
        assign: "/agents/A-17",
        customer: "/customers/C-9",
        open: "/tickets/T-2026-2048",
      },
      badges: ["vip=true", "priority=P1", "messages=7", "reopened=false"],
      preview: "Ada 将在 4 小时内回复，并优先排查支付失败问题",
      subject: "[P1] 工单 T-2026-2048 - Lin",
    });
  });

  it("编译 CMS 文章片段", () => {
    expect(findExample("cms-article-fragment").run()).toBe(
      '<article><header><span data-tone="info">Docs</span><span data-slug="orders-api">orders-api</span></header><p class="lead">一步步完成订单同步配置。</p><a href="/docs/orders-api" title="Read > docs">Read the guide</a></article>',
    );
  });

  it("编译商品卡片对象模板并保留原始类型", () => {
    expect(findExample("product-card-schema").run()).toEqual({
      cta: {
        href: "/products/usb-c-dock",
        label: "立即购买",
      },
      featured: true,
      gallery: ["/img/dock-front.png", "/img/dock-back.png"],
      inventory: 18,
      priceLabel: "CNY 899",
      title: "USB-C 扩展坞",
    });
  });

  it("对账单提醒邮件使用默认值回退", () => {
    expect(findExample("invoice-reminder-email").run()).toBe(
      'Acme Cloud 提醒你：发票 <a href="/billing/invoices/INV-9001">INV-9001</a> 金额 2400 CNY，到期日 待确认。如已付款可忽略。',
    );
  });

  it("生成 onboarding 清单消息", () => {
    expect(findExample("onboarding-checklist-message").run()).toEqual({
      cta: {
        href: "/workspaces/ws_001/setup",
        label: "继续设置",
      },
      headline: "欢迎来到 Northstar Analytics",
      owner: "Lin",
      resources: [
        {
          href: "/docs/northstar-analytics/quick-start",
          label: "快速开始",
        },
        {
          href: "/docs/northstar-analytics/data-source",
          label: "连接数据源",
        },
      ],
      steps: ["连接支付方式 Stripe", "邀请同事 Ada", "发布第一个页面 实时营收看板"],
    });
  });

  it("保留未知标签并继续渲染已知标签", () => {
    expect(findExample("unknown-tag-passthrough").run()).toBe(
      '<Message data-region="cn-east"><strong>Lin</strong>，你的工单 <span class="chip">T-2026-2048</span> 已更新。</Message>',
    );
  });

  it("执行动态函数值生成签名块", () => {
    expect(findExample("dynamic-signature-block").run()).toEqual({
      body: "Hi Lin，Ada 已更新 Enterprise 方案报价。",
      footer: {
        replyWindow: "请在 24 小时内回复。",
        signature: "Ada · 解决方案顾问",
      },
    });
  });
});

function findExample(id: string) {
  const example = examples.find((item) => item.id === id);

  if (!example) {
    throw new Error(`Missing example: ${id}`);
  }

  return example;
}
