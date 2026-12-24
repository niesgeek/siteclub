# 部署

仓库根目录就是站点根目录，纯静态，无构建步骤。

## Cloudflare Pages（推荐）

1. Cloudflare 控制台 → Workers & Pages → Create → Pages → Connect to Git
2. 选择 `niesgeek/siteclub`，生产分支 `main`
3. Build command 留空，Build output directory 填 `/`（或留空）
4. Deploy。之后每次 push 到 `main` 自动重新部署。

## GitHub Pages

仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`、目录 `/ (root)`。

注意：站内链接使用根路径（`/explore/...`），GitHub Pages 的项目子路径
（`niesgeek.github.io/siteclub/`）下链接会跳到域名根目录；用自定义域名或
Cloudflare Pages 时无此问题。

## 本地预览

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000/
```

（作品库 / 作者 / 任意门 / 收藏页会 fetch `data/*.json`，需要用 http 打开，
直接双击 HTML 文件时这些页面不会加载数据。）
