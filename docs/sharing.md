# 分享卡片与搜索收录

在[分享设置](../content/settings/share.md)中改全站和各栏的默认值。只想给一个项目或一篇文章换封面时，直接改那一篇的 `index.md`。

**首次上线前**，请把顶层 `origin` 换成自己的正式域名，更新全站与各栏的标题和简介。空模板使用 `https://example.org` 和 `index: false`。希望搜索引擎收录并让博客进入 RSS 时，再把顶层 `index` 改为 `true`。下面的预览可以检查最终值。

## 先看一张卡片

1. 在仓库根目录运行 `npm run site -- preview`。打开终端中“分享预览”给出的 `/share-preview/` 链接。默认地址是 [127.0.0.1:4321/share-preview/](http://127.0.0.1:4321/share-preview/)。
2. 选 Home、Work、Blog，或从“预览页面”选择具体条目。检查标题、简介和主体裁切。点击“查看分享图”看完整的 1200 × 630 横图。
3. 核对正式网址、搜索收录理由、图片来源和替代文字。保存 Markdown 后刷新。若切换了[内容来源](../content/settings/sources.md)，重启预览。

预览页只在开发服务中提供。`npm run preview` 和正式站都没有这个页面。复制的正式网址指向将来上线的页面，预览本身不会上传或发布。外部平台可能重新裁切、截短文字或继续使用缓存中的旧图。

## 只改一篇

例如要给 `content/blog/first-note/index.md` 换封面，先放好 `content/blog/first-note/figures/cover.jpg`。在文章开头两行 `---` 之间加入以下字段。已有 `share:` 时直接改其中的值，不重复添加。

```yaml
share:
  title: "从四条问答看搜索排序"
  description: "一次可以手算的检索实验。"
  image: ./figures/cover.jpg
  imageAlt: "四条问答在改写前后的得分对比"
  focusY: 35
```

只想改图时，删掉示例中的 `title` 和 `description`。分享标题和简介分别取值，依次查找本篇的 `share`、本篇标题或摘要、所属栏目、全站设置。分享文案不会改写正文标题或列表卡片。

[首页简介](../content/about/index.md)中的 `share:` 同时作用于 Home 和网页履历。拥有独立详情页的首页小节，可以在各自的 `index.md` 中填写 `share:`。

## 改全站或一个栏目

打开 [content/settings/share.md](../content/settings/share.md)，保留文件头两端的 `---`。直接改顶层字段，或在已有的 `home:`、`work:`、`blog:` 下缩进两个空格填写。该文件中不用再套一层 `share:`。

| 字段 | 怎样填写 |
| --- | --- |
| `origin` | 只在顶层填写正式 HTTPS 域名，如 `https://example.org`。不要加栏目、部署子路径、查询参数或本机端口 |
| `title`、`description` | 顶层必填。栏目可分别改标题与介绍，单篇可覆盖自己的分享文案 |
| `image` | `default` 用[三幅主画](../public/share/universe.jpg)，`portrait` 跟随首页照片，`./figures/cover.jpg` 用另选的图片 |
| `imageAlt` | 描述图中最重要的内容。另选图片时在同一层一起填，不能沿用另一张图的说明 |
| `fallbackAlt` | 只在顶层填写，描述缺图时显示的三幅主画 |
| `focusX`、`focusY` | 横向、纵向焦点，均为 0 至 100 的整数。默认取中心 50。数值越小越靠左、靠上，越大越靠右、靠下 |
| `index` | `true` 允许收录，`false` 请求不收录。不加引号。上一级关闭后，下一层无法单独打开 |

**图片跟着声明它的 Markdown 放。** 在 `share.md` 里给全站或任一栏目选图，都放进 `content/settings/figures/`。写在单篇里则放那一篇的 `figures/`。只用同级目录下的 JPG、JPEG、PNG 或 WebP 文件，不填外链或跨目录路径。保存版本时带上图片和对应的 Markdown。只改焦点可沿用上层选图。另选一张图时，不会继承上一张的焦点或替代文字。

**让首页跟随生活照**　在 `share.md` 里修改已有的 `home`，没有该字段时再添加。下方的 `focusY: 25` 让竖照裁成横图时多保留上方。

```yaml
home:
  image: portrait
  focusY: 25
  imageAlt: 在湖畔步道上的近照
```

没有另填 `imageAlt` 时，生活照会使用简介里的 `portraitAlt`。只想换分享图，改 `home` 下的 `image` 和 `imageAlt` 即可。若想保留原图中央，将焦点调回 50。裁切只影响分享副本。Work 和 Blog 也可使用 `image: default` 选择三幅主画。

没有设置生活照、独立分享图缺失或无法读取时，分享图回退到三幅主画。正式页面不会借用演示照片。遇到回退，先核对预览中的图片来源，再查所在目录、文件名大小写及当前所选来源。如果首页的 `portrait` 或正文引用了不存在的文件，仍须修复原引用。

## 搜索收录与订阅

只想让某篇保留公开网址、同时请求搜索引擎跳过它，可在该篇文件头的 `share:` 下写 `index: false`。要关掉整个栏目则改 `share.md` 中对应栏的 `index`。演示来源、草稿预览、示例或空白首页、没有可展示条目或附加图文的列表页都不会因 `index: true` 变为可收录。

| 地址 | 核对内容 |
| --- | --- |
| `/sitemap.xml` | 列出允许收录的正式网址。全站都展示演示时，空列表是正常结果 |
| `/rss.xml` | 只提供允许收录的 Blog 文章，按日期从新到旧排列，优先使用文章标题和摘要 |
| `/robots.txt` | 指向站点地图，并允许爬虫读取页面上的 `noindex` 指令 |

**不收录的网页仍可公开访问。** 想从网站撤下一篇，请按[管理条目](maintenance.md#管理条目)撤下并重新发布。私人内容留在本机，避免进入公开仓库。搜索引擎是否收录、何时更新，由各平台决定。
