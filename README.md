# DSH.ad · DeepSeek Harness 插件索引

社区维护的 **DSH（DeepSeek Harness）插件索引**，站点：<https://dsh.ad>。
非 DeepSeek 官方项目。

## 这个仓库是什么

- `index.json` — **format-1 插件索引**，可以直接填进 DSH 的
  `插件 → 实验性插件 → 自定义插件索引（打开） → 发现 → 添加索引源`，
  地址 `https://dsh.ad/index.json`。
- `data.json` — 网站用的紧凑数据。
- `index.html` / `app.js` / `style.css` — 纯静态页面（GitHub Pages 直接托管）。
- `build.py` — 每天拉数据、合并兼容性标记、重新生成上面两个 JSON。

## 数据来源（每次构建实时拉取）

| 来源 | 用途 | 许可 |
|---|---|---|
| [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 的 `dsh-plugin-catalog` npm 索引 | 插件清单、版本、分类、star / 下载数 | CC0-1.0 |
| [dsh-plugin-radar](https://github.com/AdamPlatin123/dsh-plugin-radar) `data/plugins-all.json` | 兼容性标记（实测可用 / 实测不兼容 / 待定） | MIT |

兼容性标记来自 radar 的最近一次快照（站点页脚会写日期）；没有匹配到的插件标「未测」。

## 怎么加进 DSH

1. 打开 DSH → **插件** → **实验性插件** → 打开 **自定义插件索引**；
2. 进入 **发现** → **添加索引源** → 填 `https://dsh.ad/index.json`；
3. 搜索、看卡片、确认来源后安装。

> 索引是第三方内容：DSH 只校验格式，不验证插件的标题、描述和来源。装插件前请自己核对。

## 本地跑

```sh
python build.py          # 重新生成 index.json + data.json
python -m http.server 8000   # 然后打开 http://127.0.0.1:8000/
```

## 每日更新

`.github/workflows/update.yml` 每天 UTC 03:17 跑一次 `python build.py`，有变化就自动提交。

## 免责声明

DSH.ad 是社区项目，与 DeepSeek 无关联。「DeepSeek Harness」「DSH」名称与商标归其所有者。
