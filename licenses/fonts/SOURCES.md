# 网站字体与授权

网站使用四个 Latin WOFF2 文件。字体保存在 `src/assets/fonts/`，由 [foundation.css](../../src/styles/foundation.css) 声明。页面和导航继承所在世界的字体。中文由系统字体补齐，缺少的粗体和斜体可能由浏览器合成。

| 页面 | 文件与来源 | 字重 | 本地授权 |
| --- | --- | --- | --- |
| Home | [philosopher-400.woff2](https://fonts.gstatic.com/s/philosopher/v21/vEFV2_5QCwIS4_Dhez5jcWBuT00.woff2) | 400 | [Philosopher](OFL-Philosopher.txt) |
| Research 正文 | [tomorrow-400.woff2](https://fonts.gstatic.com/s/tomorrow/v19/WBLmrETNbFtZCeGqgRXSe2A.woff2) | 400 | [Tomorrow](OFL-Tomorrow.txt) |
| Research 标题 | [tomorrow-500.woff2](https://fonts.gstatic.com/s/tomorrow/v19/WBLhrETNbFtZCeGqgR0hWHXPDMU.woff2) | 500 | [Tomorrow](OFL-Tomorrow.txt) |
| Blog 与文章页 | [marcellus-400.woff2](https://fonts.gstatic.com/s/marcellus/v14/wEO_EBrOk8hQLDvIAF81VvoK_kgXiQ.woff2) | 400 | [Marcellus](OFL-Marcellus.txt) |

三组字体均采用 SIL Open Font License 1.1。授权原文来自 Google Fonts 的 [Philosopher](https://raw.githubusercontent.com/google/fonts/main/ofl/philosopher/OFL.txt)、[Tomorrow](https://raw.githubusercontent.com/google/fonts/main/ofl/tomorrow/OFL.txt) 目录，以及 [Fontsource Marcellus 5.3.1](https://registry.npmjs.org/@fontsource/marcellus/-/marcellus-5.3.1.tgz) 中的 `package/LICENSE`。更换字体时请一并核对来源和授权。

## 文件校验

在仓库根目录运行 `shasum -a 256 src/assets/fonts/*.woff2` 可与下表比对。

| 文件 | SHA-256 |
| --- | --- |
| `marcellus-400.woff2` | `be9d4883e7f45ed729a83c255d68ea7329fa84fefe84ce44cf1668792a628c3a` |
| `philosopher-400.woff2` | `aa134eeaa3e21f618aadf4347ca88893f72aef19cd9ecde6cfe449f3d0b5fa25` |
| `tomorrow-400.woff2` | `dac69cca61d2805962bbf7f6a8d49478bfd39b3d82298da13d1009128ceea804` |
| `tomorrow-500.woff2` | `a6fd1fd22a3d556231f54f6f21fc510477f2edfb95af874ae65f8ffb3b73bb07` |
