# Ageha 的个人博客

基于 [Hugo](https://gohugo.io) 的静态博客，Notion 极简风格，部署在 Cloudflare Workers。

## 本地开发

需要 Hugo extended 0.164+ 和 Node.js 20.11+。

```bash
hugo server   # 本地预览：http://localhost:1313
npm ci        # 安装测试依赖（首次）
npm test      # 构建到 .test-build/ 并运行页面检查
```

## 目录

| 路径 | 内容 |
|---|---|
| `content/posts/` | 文章（Markdown，front matter 含 title / date / tags / summary） |
| `content/about.md`、`content/acknowledgements.md` | 关于页、致谢页 |
| `data/tech.toml` | 首页技能栈 |
| `data/tags.toml` | 标签颜色（Notion 色板） |
| `assets/images/cover.jpg` | 关于页横幅封面：换图直接替换文件，裁切位置改 `hugo.toml` 的 `coverPosition` |
| `hugo.toml` | 站点信息：作者、邮箱、GitHub、简介、首页大标题 `heroTitle` 等 |
| `assets/css/`、`assets/js/` | 样式与脚本，由 Hugo 合并、压缩、加指纹 |
| `layouts/` | 页面模板 |
| `static/` | 原样复制的静态文件（头像、图标、致谢页图片、Inter 字体） |
| `test/` | `node:test` 页面检查 |

## 写文章

```bash
hugo new posts/my-post.md
```

小标题请用 `##` / `###`，不要用单独成段的加粗文字。

front matter 可选 `icon`（卡片封面上的 emoji）和 `cover`（卡片封面图，`static/` 下的路径）。不填 `cover` 时，封面用第一个标签的颜色做底、中间放 `icon`。

提示块（Notion callout）：

```markdown
{{< callout "💡" "blue" >}}
支持 **Markdown**。
{{< /callout >}}
```

第一个参数是图标，第二个是颜色（gray brown orange yellow green blue purple pink red，默认 gray），也可以写成 `icon="⚠️" color="red"`。文章的 `summary` 会自动显示成正文开头的 💡 提示块。

「最后更新」默认取 git 提交时间；只改了标记、不想让日期变化时，可以在 front matter 里写 `lastmod`。

## 部署

推送到 `main` 后，GitHub Actions 先运行 `npm test`，通过后执行 `hugo --gc` 并用 Wrangler 部署到 Cloudflare。测试不通过不会部署。
