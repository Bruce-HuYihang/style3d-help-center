# Style3D 智能帮助中心

基于 RAG 架构的 Style3D 产品文档智能问答系统，支持自然语言检索 429 篇帮助文档。

## 功能特性

- **智能问答** — LLM 驱动的多轮对话，支持自然语言提问产品使用问题
- **两阶段检索** — LLM 提取搜索关键词（含同义词/多语言扩展）→ 多关键词并行检索 → 分数累加排序
- **闲聊过滤** — 非产品相关问题自动识别，不触发文档检索，直接走通用对话
- **文档引用跳转** — 回答中引用的文档可直接点击跳转到原文
- **SSE 流式输出** — 实时显示 AI 回答生成过程，含检索文档可视化
- **树状分类导航** — 7 个一级分类、4 层深度，面包屑导航 + 逐级展开
- **多后端支持** — 支持 DashScope (通义千问) / OpenAI 兼容 API 切换
- **响应式设计** — 桌面端 + 移动端适配

## 技术架构

```
用户提问
  ↓
LLM 提取关键词（3-6 个，含同义词/英文翻译）
  ↓
多关键词并行检索 429 篇文档（TF-IDF 相似度）
  ↓
分数累加排序 → Top-N 文档作为上下文
  ↓
LLM 生成回答（SSE 流式）+ 文档引用标记
  ↓
前端渲染（引用跳转、Markdown 格式化）
```

## 技术栈

- **后端：** Node.js（零第三方依赖，纯原生 HTTP）
- **前端：** 原生 HTML/CSS/JS（无框架）
- **LLM：** DashScope API (qwen-plus) / OpenAI 兼容接口
- **爬虫：** Puppeteer（处理 JS 动态渲染页面）
- **部署：** Cloudflare Tunnel / Vercel

## 数据规模

| 指标 | 数值 |
|------|------|
| 文档总数 | 429 篇 |
| 一级分类 | 7 个 |
| 最大层级深度 | 4 层 |
| 本地化图片 | 1,744+ 张 |
| 图片总大小 | ~295 MB |

## 快速开始

### 1. 环境要求

- Node.js 16+
- LLM API Key（DashScope 或 OpenAI 兼容服务）

### 2. 配置

创建 `.env` 文件：

```bash
OPENAI_API_KEY=your-api-key
OPENAI_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
OPENAI_MODEL=qwen-plus
```

### 3. 图片资源

图片资源（~295MB）未包含在仓库中。运行时如果 `images/` 目录缺失，文档中的图片将显示为占位符，不影响问答功能。

### 4. 启动

```bash
node server.js
# 访问 http://localhost:3456
```

## 项目结构

```
├── index.html      # 入口页面
├── app.js          # 前端逻辑（路由、搜索、对话、UI 交互）
├── data.js         # 429 篇文档数据（含全文、分类、层级关系）
├── styles.css      # 样式（响应式 + 文章排版 + 树状导航）
├── server.js       # 后端（LLM 代理 + 文档检索 + SSE 流式输出）
├── .env            # 环境变量（API Key，不含在仓库中）
└── images/         # 本地化图片资源（不含在仓库中）
```

## License

MIT
