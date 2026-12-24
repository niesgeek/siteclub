# siteclub · 旷野 Wilderness 静态复刻版

对 https://www.wsite.club/ 的全站功能复刻：主要频道与详情页齐全，数据静态化，
可直接部署到 Cloudflare Pages / GitHub Pages（无构建命令，仓库根目录即站点根目录）。

## 内容

- 首页：编辑推荐（可换一组）、旷野寻踪横幅、更多推荐、周刊 / 点亮榜 / 专题侧栏
- 作品库：333 件作品，搜索 + 访问条件 / 类型 / 语言 / 心情筛选，4 种排序，分页
- 作品详情 ×333、作者索引 + 作者主页 ×264
- 旷野周刊 ×7 期、专题 ×8、任意门（随机漫游）、每周 / 总点亮榜
- 收藏夹、账号（登录 / 注册 / 找回）、提交作品（三步表单）、反馈、处理进度
- 关于、收录原则、隐私、试着做个网站、加个鸡腿、旷野寻踪、达兰远征（含 6 篇手记）、作品库历史
- 外观：3 种配色（原野绿 / 暖纸与陶红 / 浅灰与赭黄）、明暗、动效开关
- RSS（`/explore/feed.xml`、`/explore/magazine/feed.xml`）、`sitemap.xml`、`404.html`

## 数据与模拟说明

- 数据快照日期：2026-12-24，存放在 `data/*.json`（works / creators / magazine /
  collections / pages / meta）。作品封面图热链原站 `www.wsite.club`，未本地化。
- 登录、点亮、收藏、投稿、反馈、进度查询均为**本地模拟**：数据只存在浏览器
  `localStorage`（键前缀 `siteclub:`），没有后端。投稿 / 反馈会生成 `WS-XXXXXX`
  回执码，可在处理进度页查询本机记录。
- 页脚未包含原站的 ICP / 公安备案号；正式上线自有站点时请替换品牌、邮箱与备案信息。

## 重新生成

改完 `data/*.json` 或 `build.py` 后运行：

```bash
python3 build.py
```

生成的 HTML 已提交进仓库，部署时不需要执行构建。

## 部署

见 [DEPLOY.md](DEPLOY.md)。
