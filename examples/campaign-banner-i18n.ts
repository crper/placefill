import { compile } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template =
  '<Banner tone="{{campaign.tone}}"><Title>{{campaign.title}}</Title><Body>Hi {{user.name}}，你有 {{campaign.benefit}}可领取。</Body><Cta href="/campaigns/{{campaign.id}}">{{campaign.cta}}</Cta></Banner>';

const options = {
  tags: {
    Banner: '<section data-tone="{{attrs.tone}}">{{children}}</section>',
    Title: "<h2>{{children}}</h2>",
    Body: "<p>{{children}}</p>",
    Cta: '<a href="{{attrs.href}}" class="cta">{{children}}</a>',
  },
};

const cases = [
  {
    label: "新客首单",
    values: {
      user: { name: "Lin" },
      campaign: {
        tone: "promo",
        title: "首单免邮",
        benefit: "1 张免邮券",
        id: "NEW-01",
        cta: "立即领取",
      },
    },
  },
  {
    label: "老客复购",
    values: {
      user: { name: "Ada" },
      campaign: {
        tone: "loyalty",
        title: "老客专享满减",
        benefit: "2 张满减券",
        id: "LOYAL-02",
        cta: "去看看",
      },
    },
  },
  {
    label: "沉默用户召回",
    values: {
      user: { name: "Qin" },
      campaign: {
        tone: "revive",
        title: "回来逛逛",
        benefit: "8 折回归礼",
        id: "REVIVE-03",
        cta: "查看礼遇",
      },
    },
  },
];

const compiled = compile(template, options);

export const example: ExampleCase = {
  id: "campaign-banner-i18n",
  title: "营销横幅（编译后多次渲染）",
  summary: "同一模板对不同活动和用户分组重复渲染",
  source: {
    template,
    options,
    cases,
  },
  run() {
    return cases.map((item) => ({
      label: item.label,
      value: compiled.render(item.values).value,
    }));
  },
};

if (isMainModule(import.meta.url)) {
  printExample(example);
}
