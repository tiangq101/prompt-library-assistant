# 提示词管理助手

一款个人使用的 Chrome 插件，用来保存、搜索、复制和管理常用提示词。

它适合每天高频使用 AI 工具的人：把好用的提示词沉淀成自己的文库，后续在浏览器里快速搜索标题、一键复制复用。数据默认保存在本地浏览器，也可以手动配置飞书多维表格同步。

<p align="center">
  <img src="./docs/images/popup.png" alt="提示词管理助手 Popup" width="420" />
</p>

<p align="center">
  <img src="./docs/images/manage.png" alt="提示词管理助手管理页" width="860" />
</p>

## 主要功能

- 本地提示词文库：数据保存在 Chrome 本地存储中
- 新增、编辑、删除提示词
- 按标题搜索提示词
- 分类和标签筛选
- 一键复制提示词正文
- Popup 快速面板和完整管理页
- 可选飞书多维表格同步
- 不接外部 AI 服务，不上传到第三方服务器

## 快速安装

适合只想直接使用插件的人。

1. 在 GitHub 页面点击 `Code` -> `Download ZIP`
2. 解压下载的 ZIP 文件
3. 打开 Chrome，进入 `chrome://extensions/`
4. 打开右上角「开发者模式」
5. 点击「加载已解压的扩展程序」
6. 选择项目里的 `dist/` 文件夹
7. 点击浏览器右上角插件图标，开始使用

如果修改过源码，需要先重新构建，再加载新的 `dist/`。

```bash
npm install
npm run build
```

## 使用方式

### 保存提示词

点击「新增」，填写：

- 标题
- 提示词正文
- 分类
- 标签
- 备注

标题和正文为必填，其余字段可选。

### 搜索和复制

在 Popup 顶部搜索框输入标题关键词，即可快速筛选提示词。点击卡片右侧「复制」按钮，会把提示词正文复制到剪贴板。

### 管理页

点击 Popup 右上角设置按钮，可以打开完整管理页。管理页适合编辑长提示词、查看更多内容、配置飞书同步。

## 飞书同步配置

飞书同步是可选能力。不开启飞书时，插件可以完全本地使用。

在管理页填写：

- App ID
- App Secret
- App Token
- Table ID

推荐飞书多维表格字段：

| 字段名 | 用途 |
| --- | --- |
| 标题 | 提示词标题 |
| 正文 | 提示词正文 |
| 分类 | 单一分类 |
| 标签 | 多个标签，用逗号分隔 |
| 备注 | 使用场景或注意事项 |
| 更新时间 | ISO 时间字符串 |

飞书应用需要具备访问对应多维表格的权限，并开通读取和写入记录的能力。

## 本地开发

```bash
npm install
npm run dev
```

开发预览地址：

- Popup：http://127.0.0.1:5173/popup.html
- 管理页：http://127.0.0.1:5173/manage.html

构建生产版本：

```bash
npm run build
```

构建产物会生成到 `dist/`，Chrome 加载扩展时选择这个目录。

## 技术栈

- React
- TypeScript
- Vite
- Chrome Extension Manifest V3
- lucide-react

## 数据与隐私

- 本地文库数据保存在 `chrome.storage.local`
- 飞书凭证也只保存在本地浏览器存储中
- 插件不接入任何外部 AI 服务
- 插件不经过第三方服务器转发提示词内容
- 只有在用户主动配置飞书后，才会和飞书开放接口通信

## 目录结构

```text
.
├── dist/                 # 可直接加载到 Chrome 的构建产物
├── docs/images/          # README 截图
├── public/manifest.json  # Chrome 插件清单
├── src/                  # 插件源码
├── popup.html            # Popup 入口
├── manage.html           # 管理页入口
└── PRD.md                # 产品需求文档
```

## 许可证

当前项目用于个人提示词管理和学习实践。后续如需开源协议，可以在仓库中补充 `LICENSE` 文件。
