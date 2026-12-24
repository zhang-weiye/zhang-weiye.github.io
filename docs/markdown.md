# Markdown 写作速查

Blog 和 Work 都只需一份 `index.md`，配图放同级 `figures/`，附件放 `files/`。无需准备 HTML 或 Notebook。第一次使用可先看[一页上手指南](quickstart.md)。

**对照完整样例**　[检索实验原文](../tests/fixtures/reading/near-duplicates/index.md) · [配图](../tests/fixtures/reading/near-duplicates/figures/ranking.svg) · [数据附件](../tests/fixtures/reading/near-duplicates/files/ranking.csv)

直接试写时，把上面的 [`near-duplicates/` 文件夹](../tests/fixtures/reading/near-duplicates/)整个复制到 `drafts/blog/` 或 `drafts/research/`。如已有同名文件夹，先给副本换个名字。运行 `npm run site -- preview --real --drafts` 后打开对应栏目。样文已设为 `draft: true`，可以只改正文和素材，不必先配置栏目来源。

## 选模板，写标题

在仓库根目录任选一条命令创建本机草稿。打开命令提示的 `index.md`，在文件开头的两条 `---` 之间改字段，在第二条横线下方写正文。

| 栏目 | 创建命令 | 必填字段 | 可选的 `emblem` |
| --- | --- | --- | --- |
| [Blog](../templates/blog/index.md) | `npm run site -- new blog first-note` | `title`、`date`、`draft` | `quill`、`hourglass`、`book` |
| [Work](../templates/research/index.md) | `npm run site -- new work first-study` | `title`、`description`、`draft` | `laptop`、`chip`、`arm` |

Work 卡片需要代码或数据集按钮时，在文件头使用 [`links` 列表](writing.md#研究资源)。普通链接只显示在正文。

日期写成 `date: "2026-12-24"`。保留 `draft: true` 试读。省略 `emblem` 可自动选图，手动填写时只用本栏的值。

`title` 已生成主标题。正文用 `## 章节` 和 `### 小节`，这两级会进入目录。默认至少有 4 个二级标题时显示目录。文件头写 `toc: true` 可让只有一个章节或小节的短文也显示目录，写 `toc: false` 可关闭。

## 代码和运行结果

代码块开头写语言名，读者可复制代码。实际运行后，把希望展示的结果另贴到 `output` 块。网站只显示你保存的内容，不会运行代码或自动刷新结果。

````markdown
```python
print(round(5 / 7, 3))
```

```output
0.714
```
````

## 表格、引文和素材

表格第二行的冒号控制对齐。引用段落以 `>` 和一个空格开头。图片单独成段，方括号里描述画面，双引号里写可见图注。点击配图打开大图，再点图片或 `+` 可放大细节，用方向键或触控滑动查看，按 Esc 回到原处。附件链接前不加 `!`。

```markdown
| 片段 | 相似度 |
| :--- | ---: |
| A | 0.714 |

> 周日闭馆后可以还书吗？

![四条结果的得分对比](./figures/plot.png "图 1 · 改写前后的排序")

[下载数据](./files/data.csv)
```

路径相对当前 `index.md`。换成实际文件名并核对大小写。宽表格和长代码可在各自区域内横向滚动。[查看支持的附件类型](writing.md#插图和附件)

## 数学公式

行内写 `$x^2$`。表示金额时转义美元符号，如 `\$20`。独立公式用两行 `$$` 包住。需要编号时，在公式块里加一个唯一的 `\label{eq:score}`，正文用 `\eqref{eq:score}` 跳转。

```markdown
$$
\begin{aligned}
J(A,B) &= \frac{|A \cap B|}{|A \cup B|} \\
       &= \frac{5}{7}
\end{aligned}
\label{eq:score}
$$

按式 \eqref{eq:score} 计算，得分约为 0.714。
```

公式使用 KaTeX 排版。多行推导用 `aligned`，矩阵可写成 `$\begin{bmatrix}1 & 2 \\ 3 & 4\end{bmatrix}$`。

## 脚注和文献

在需要补充说明的词后写 `[^note]`，文末另起一段写 `[^note]: 这里写补充说明。`。

引用文献时，把下面这组字段放进文件头。用自己的文献信息替换示例，`url` 可省略。

```yaml
references:
  - id: ref-1
    text: "作者，文章标题，年份。"
```

正文写 `[@ref-1]`。每条文献的 `id` 须唯一，用小写英文字母、数字和单个连字符。编号按首次引用顺序生成，多次引用同一项时复用它的 `id`。

## 试读和发布

手机试读时，展开顶部目录跳到某节，检查标题是否完整露出。代码、宽表格和长公式可在各自区域左右滑动。点插图进入大图，再点局部放大，拖动查看细节。关闭后会回到原图。以上功能使用同一份 Markdown，无需另写手机版。

运行 `npm run site -- preview --real --drafts`，检查目录跳转、复制内容、公式与引用、图片和下载。以 Blog 为例，停止预览后运行 `npm run site -- promote blog first-note --confirm first-note`，把整份草稿转入正式目录。Work 用 `work` 和对应目录名。核对[来源与草稿状态](writing.md#在本机试读草稿)。运行[发布前检查](deployment.md#发布前清单)后再决定是否推送。以上命令都不会上传文件。
