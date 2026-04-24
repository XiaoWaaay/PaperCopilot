# 论文阅读辅助网站

基于 `Next.js + Prisma + SQLite` 的论文阅读辅助 MVP，支持：

- 上传论文 PDF
- 段落级双语对照阅读
- 选中文本创建彩色下划线并生成局部分析
- 生成整篇论文的全局赏析
- 在分析线程中继续追问并保存对话

## 启动方式

1. 复制环境变量

```bash
cp .env.example .env
```

2. 生成 Prisma Client 并创建数据库

```bash
npm run db:generate
npm run db:push
```

3. 启动开发环境

```bash
npm run dev
```

## 环境变量

- `DATABASE_URL`: SQLite 数据库路径
- `LLM_API_KEY`: OpenAI 兼容接口密钥
- `LLM_BASE_URL`: OpenAI 兼容接口地址
- `LLM_MODEL`: 默认模型名
- `SEARCH_API_KEY`: 第三方搜索 API 密钥
- `SEARCH_API_URL`: 搜索接口地址
- `OCR_API_URL`: OCR 服务地址，未配置时回落到无 OCR 占位提示
- `OCR_API_KEY`: OCR 服务密钥
- `FILE_STORAGE_DIR`: 本地文件存储目录

## 当前实现边界

- 首版阅读器采用结构化文本阅读视图，不直接在 PDF 画布上批注。
- 未配置 `LLM_API_KEY` 时，翻译与分析会返回示例性占位结果，便于先验证产品交互。
- 未配置 `OCR_API_URL` 时，扫描件 PDF 会提示 OCR 未配置。
