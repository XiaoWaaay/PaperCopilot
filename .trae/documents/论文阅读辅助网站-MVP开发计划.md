# 论文阅读辅助网站 MVP 开发计划

## Summary

目标是从空仓库启动一个 `Next.js` 全栈的论文阅读辅助网站 MVP，首版聚焦以下主流程：

1. 用户上传论文 PDF。
2. 系统完成文本提取与结构化切分，提供段落级双语对照阅读。
3. 用户可选中论文局部内容，发起大模型分析，并将结果与彩色下划线批注绑定保存。
4. 用户可在右侧查看整篇论文的全局分析结果，并对分析结果进行隐藏、展开、保存。
5. 用户可围绕局部分析结果或全局分析结果继续追问，与大模型进行多轮问答，并保存对话。

首版定位为 `MVP 验证版`，约束如下：

- 技术栈采用 `Next.js` 全栈方案。
- 不做登录，按单机/单用户场景设计。
- AI 能力采用 `OpenAI 兼容接口`，便于后续切换不同模型供应商。
- 联网搜索采用 `第三方搜索 API`，并在局部分析与全局分析中都支持搜索增强。
- 数据持久化采用 `本地磁盘 + SQLite`。
- PDF 范围包含 `文本型 PDF + 扫描件 PDF`，扫描件通过 OCR 兜底。

## Current State Analysis

当前仓库经过只读探索，结论如下：

- 项目根目录 `/Users/bytedance/Desktop/GithubProject/论文阅读辅助插件` 为空目录。
- 未发现现有前端、后端、数据库、样式系统或构建脚手架。
- 未发现已有产品文档、接口定义、测试工程或部署配置。

这意味着本次执行需从 `0 -> 1` 建立完整的首版工程骨架、数据层、服务层、页面与交互。

## Assumptions & Decisions

### 产品决策

- 首版完整度为 `MVP`，优先保证核心阅读与分析闭环，不先做账号、计费、权限管理、多租户。
- 双语翻译采用 `段落级双语对照`，不是逐句对照，也不是整页切换。
- 局部分析结果挂载在 `右侧详情面板`，正文区域仅显示彩色下划线与选中态。
- 局部分析与全局分析都支持 `保存`、`隐藏/展开`、`回看`。
- 后续追问基于已有分析线程继续对话，不重新创建孤立结果。

### 技术决策

- 前端/服务端框架：`Next.js App Router + TypeScript`。
- UI 方案：`Tailwind CSS + 组件库（推荐 shadcn/ui 风格）`，用于快速搭建阅读器、侧栏、抽屉、表单和对话界面。
- 数据库：`SQLite + Prisma`。
- 文件存储：PDF 原文件、本地生成的预览图片或中间文本文件存放在项目本地可配置目录。
- PDF 解析：
  - 优先走 `文本提取`。
  - 对无法直接提取文本的页走 `OCR`。
  - 页面级结果统一归并为文档结构，供翻译、选区分析、全文分析使用。
- AI 接入：
  - 统一封装 `LLM Provider` 适配层，对外暴露一致的生成、问答、结构化输出能力。
  - 通过提示词模板分别处理翻译、局部分析、全局分析、追问对话。
- 搜索接入：
  - 封装 `Search Provider` 适配层。
  - 允许分析任务根据场景开启或关闭联网增强。
- 首版以 `服务端任务同步执行 + 前端轮询/流式展示` 为主，不先引入复杂任务队列。

### 风险与边界

- 扫描件 OCR 会显著增加工程复杂度，因此首版需明确采用 `可插拔 OCR 服务`，若本地 OCR 效果不稳定，则优先预留服务接口并接可用云端 OCR。
- PDF 文本坐标和网页选区坐标不完全等价，因此首版不做原生 PDF canvas 精准坐标标注，优先采用 `结构化文本阅读视图` 承载翻译、选中、下划线和交互。
- “专业性翻译” 依赖模型能力与提示词约束，首版通过术语保留、学术风格提示、双语并排展示提高质量，但不承诺人工校审级准确率。

## Proposed Changes

### 1. 初始化工程与基础设施

新增并配置以下工程基础：

- `package.json`
  - 初始化 `Next.js + TypeScript` 项目。
  - 定义开发、构建、数据库迁移、测试命令。
- `next.config.*`
  - 配置服务端文件上传大小限制、图片域名或静态资源规则。
- `tsconfig.json`
  - 建立路径别名。
- `tailwind.config.*`、`postcss.config.*`、`app/globals.css`
  - 建立全局样式与设计令牌。
- `.env.example`
  - 提供数据库路径、LLM API Base URL、LLM API Key、搜索 API Key、OCR 配置等环境变量模板。
- `prisma/schema.prisma`
  - 建立 SQLite 数据模型。

目的：

- 让项目具备可以直接开发、运行、迁移数据库和接入 AI/搜索服务的基础能力。

### 2. 设计核心数据模型

在 `prisma/schema.prisma` 中建立以下核心实体：

- `Paper`
  - 论文主记录。
  - 字段建议：`id`、`title`、`sourceFileName`、`filePath`、`status`、`pageCount`、`abstract`、`createdAt`、`updatedAt`。
- `PaperPage`
  - 每页的解析结果。
  - 字段建议：`paperId`、`pageNumber`、`textContent`、`ocrTextContent`、`parseSource`。
- `PaperBlock`
  - 段落级/块级文本单元，是双语对照和局部选区映射的基础。
  - 字段建议：`paperId`、`pageNumber`、`blockIndex`、`sectionTitle`、`originalText`、`translatedText`、`charStart`、`charEnd`。
- `Highlight`
  - 用户局部选中后的彩色标记。
  - 字段建议：`paperId`、`color`、`quoteText`、`anchorData`、`createdAt`。
  - `anchorData` 用 JSON 保存 block 范围、起止偏移、上下文片段，便于回放和重定位。
- `AnalysisThread`
  - 某一次分析会话，既可用于局部分析，也可用于全局分析。
  - 字段建议：`paperId`、`highlightId`、`type`（`local`/`global`）、`title`、`status`、`isCollapsed`、`createdAt`、`updatedAt`。
- `AnalysisMessage`
  - 分析线程中的消息，用于首轮输出和后续追问。
  - 字段建议：`threadId`、`role`（`system`/`user`/`assistant`/`tool`）、`content`、`searchContext`、`createdAt`。
- `SavedViewPreference`
  - 记录界面偏好，例如侧栏宽度、默认语言显示方式、默认高亮颜色。

目的：

- 保证上传、解析、翻译、批注、分析、追问、隐藏/展开等能力都能被结构化保存。

### 3. 建立服务端目录与能力分层

建议新增以下目录：

- `app/`
  - 页面与 API 路由入口。
- `components/`
  - 上传器、阅读器、双语段落、批注菜单、右侧分析面板、对话面板等 UI 组件。
- `lib/db/`
  - Prisma 客户端封装。
- `lib/pdf/`
  - PDF 读取、文本提取、OCR 调度、结构化切分。
- `lib/ai/`
  - 模型调用适配器、提示词模板、结构化输出解析。
- `lib/search/`
  - 第三方搜索 API 适配层。
- `lib/papers/`
  - 论文上传、存储、解析、状态流转服务。
- `lib/analysis/`
  - 局部分析、全局分析、对话追问的编排逻辑。
- `lib/highlights/`
  - 选区持久化、重定位、颜色管理。
- `lib/validation/`
  - 使用 `zod` 定义请求参数与响应结构。
- `types/`
  - 前后端共享类型定义。

目的：

- 将页面渲染、业务编排、外部服务接入、数据库访问解耦，避免 MVP 后期难以扩展。

### 4. 规划页面与信息架构

建议页面结构如下：

- `app/page.tsx`
  - 网站首页。
  - 展示产品介绍、上传入口、最近论文列表。
- `app/papers/[paperId]/page.tsx`
  - 论文阅读主界面。
  - 左侧/中间为阅读与双语对照区，右侧为分析侧栏。
- `app/api/...`
  - 上传、解析、翻译、分析、追问、搜索、保存等接口。

阅读主界面的布局建议：

- 顶部栏
  - 论文标题、解析状态、切换视图、重新分析入口。
- 主阅读区
  - 按章节/段落展示原文与译文。
  - 支持文本选中。
  - 已分析选区显示彩色下划线。
- 右侧功能面板
  - `局部分析` 标签页：展示当前选区的分析线程与追问对话。
  - `全局赏析` 标签页：展示整篇论文分析，包括优点、创新点、章节写法、连贯关系、不足等。
  - 每个分析块都支持折叠、展开、保存状态。

### 5. 定义核心用户流程

#### 5.1 上传与解析流程

1. 用户上传 PDF。
2. 服务端保存文件到本地存储目录。
3. 系统创建 `Paper` 记录并进入 `processing` 状态。
4. 执行 PDF 文本提取。
5. 对提取失败或文本稀疏的页面执行 OCR。
6. 将结果切分为 `PaperBlock`。
7. 生成段落级译文并回填 `translatedText`。
8. 前端轮询或流式刷新状态，完成后进入阅读页面。

#### 5.2 局部选中分析流程

1. 用户在段落阅读视图中选中一段文字。
2. 前端弹出轻量工具条，允许选择颜色并发起分析。
3. 服务端保存 `Highlight`。
4. 创建 `AnalysisThread(type=local)`。
5. 调用搜索服务抓取相关背景信息。
6. 调用 LLM 输出结构化分析结果，重点覆盖：
   - 这段内容的含义
   - 这段内容的创新点
   - 关键术语/方法补充
   - 与论文主线的关系
7. 前端将结果显示在右侧详情面板。
8. 用户后续点击同一高亮时，可重新打开该线程并查看历史分析与追问。

#### 5.3 全局分析赏析流程

1. 用户进入论文页后可主动触发全局分析，也可在解析完成后自动触发首轮分析。
2. 服务端创建 `AnalysisThread(type=global)`。
3. 可选地先调用搜索 API，补充论文涉及方法、任务背景、相关工作信息。
4. 调用 LLM 输出结构化结果，至少包含：
   - 论文核心问题与解决内容
   - 创新点拆解
   - 写作优点
   - 优秀写作手法
   - 各章节写法分析
   - 章节之间的连贯关系
   - 可能的不足与改进建议
5. 右侧功能列表以分组卡片方式展示，每组支持折叠与保存。

#### 5.4 追问对话流程

1. 用户在任一分析线程下输入追问。
2. 服务端读取该线程的历史消息。
3. 若线程配置启用联网增强，则再次调用搜索 API。
4. 将论文上下文、历史消息、搜索结果一起发送给 LLM。
5. 将回复以 `AnalysisMessage` 追加保存。
6. 前端实时显示对话历史，并允许折叠历史消息。

### 6. 定义 API 设计

建议在 `app/api` 下提供以下接口：

- `POST /api/papers/upload`
  - 接收 PDF 文件。
  - 返回 `paperId` 与初始状态。
- `GET /api/papers`
  - 获取论文列表。
- `GET /api/papers/:paperId`
  - 获取论文详情、解析状态、统计信息。
- `GET /api/papers/:paperId/blocks`
  - 获取段落级原文/译文数据。
- `POST /api/papers/:paperId/translate`
  - 手动触发或重跑翻译。
- `POST /api/papers/:paperId/global-analysis`
  - 创建或刷新全局分析线程。
- `GET /api/papers/:paperId/highlights`
  - 获取已有彩色下划线与关联线程摘要。
- `POST /api/papers/:paperId/highlights`
  - 创建高亮与局部分析线程。
- `PATCH /api/highlights/:highlightId`
  - 更新颜色、标题、折叠状态等。
- `GET /api/threads/:threadId`
  - 获取线程详情与消息历史。
- `POST /api/threads/:threadId/messages`
  - 在线程内追加追问并获取回复。
- `PATCH /api/threads/:threadId`
  - 更新线程折叠/保存状态。

接口要求：

- 输入输出全部经过 `zod` 校验。
- 分析类接口优先支持 `streaming`，至少在 UI 层提供逐步显示能力。
- 所有返回都带明确的 `status` 字段，便于前端处理处理中、完成、失败状态。

### 7. 设计 AI 提示词与输出结构

建议为不同任务定义独立提示词模板与结构化输出 schema：

- `translation`
  - 要求保留学术术语、公式符号、引用编号。
  - 输出：译文、术语说明、置信提示。
- `local-analysis`
  - 输出字段建议：
    - `summary`
    - `meaning`
    - `innovationPoints`
    - `technicalNotes`
    - `relatedContextFromSearch`
    - `limitationsOrCautions`
- `global-analysis`
  - 输出字段建议：
    - `paperOverview`
    - `problemsSolved`
    - `majorInnovations`
    - `writingStrengths`
    - `writingTechniques`
    - `sectionBreakdown`
    - `sectionCoherence`
    - `possibleWeaknesses`
- `thread-followup`
  - 基于线程历史继续回答，要求引用先前结论并避免前后矛盾。

目的：

- 降低模型输出形态飘忽的问题，方便前端做稳定展示和折叠。

### 8. 设计关键 UI 组件

建议新增以下组件：

- `components/upload/PdfUploader.tsx`
  - 上传 PDF，显示处理进度。
- `components/paper/BilingualReader.tsx`
  - 渲染段落级双语对照。
- `components/paper/TextSelectionToolbar.tsx`
  - 文本选中后展示颜色选择与分析按钮。
- `components/paper/HighlightUnderline.tsx`
  - 渲染彩色下划线与 hover/click 状态。
- `components/sidebar/AnalysisSidebar.tsx`
  - 右侧分析主面板。
- `components/sidebar/LocalThreadPanel.tsx`
  - 当前高亮的局部分析与追问区。
- `components/sidebar/GlobalAnalysisPanel.tsx`
  - 全局分析赏析展示区。
- `components/chat/ThreadChat.tsx`
  - 多轮对话消息列表与输入框。
- `components/common/CollapsibleCard.tsx`
  - 支持隐藏、展开、保存状态的通用卡片。

### 9. 处理高亮与回看机制

首版高亮方案采用“结构化文本锚点”，不做 PDF 原像素坐标锚定。

实现方式：

- 选区记录以下信息：
  - 所属 `paperId`
  - 起止 `blockId`
  - 起止字符偏移
  - 原文片段 `quoteText`
  - 前后文摘要
  - 颜色值
- 页面重渲染时，根据 block 和偏移重新切分文本并包裹下划线样式。
- 点击高亮时：
  - 激活右侧局部分析线程。
  - 自动滚动到对应线程。

这样可以满足：

- 自定义颜色。
- 下划线标记可回看。
- 分析默认可隐藏，点击才显示。

### 10. OCR 与解析策略

由于首版要支持扫描件 PDF，建议采用两层策略：

- 第一层：文本提取
  - 对普通学术 PDF 优先走直接文本解析。
- 第二层：OCR 兜底
  - 对无文本层或文本质量过差的页面执行 OCR。

实现建议：

- 在 `PaperPage.parseSource` 中记录当前页是 `text` 还是 `ocr`。
- 为后续质量排查保留原始页面文本。
- 如果 OCR 服务失败，页面状态需保留错误说明，并允许用户重试。

### 11. 测试与验收设计

建议添加以下层级验证：

- 单元测试
  - 文本块切分逻辑。
  - 高亮 anchor 重定位逻辑。
  - AI 输出 schema 解析逻辑。
- 集成测试
  - 上传 PDF -> 生成 `Paper` -> 生成 `PaperBlock`。
  - 创建局部分析 -> 线程与消息落库。
  - 追问对话 -> 消息追加保存。
- 端到端验证
  - 上传一篇论文。
  - 查看双语对照。
  - 选中段落，选择颜色并生成分析。
  - 点击已有高亮重新查看分析。
  - 触发全局分析。
  - 在全局或局部分析下继续追问。

MVP 验收标准：

- 可以上传至少一个 PDF 并完成解析。
- 至少能稳定展示段落级原文/译文。
- 能对选中文本创建彩色下划线并成功保存分析结果。
- 关闭页面后重新进入，仍能看到论文、下划线、分析结果和追问对话。
- 全局分析可以折叠、展开、保存，并支持再次追问。

## Implementation Steps

按以下顺序执行最稳妥：

1. 初始化 `Next.js`、`TypeScript`、`Tailwind`、`Prisma`、基础目录与环境变量模板。
2. 完成 `SQLite` 数据模型与首轮迁移。
3. 建立论文上传、本地文件存储、PDF 解析与 OCR 兜底链路。
4. 建立段落级 `PaperBlock` 生成与译文写回逻辑。
5. 完成首页与论文阅读页骨架。
6. 完成双语对照阅读区与段落渲染。
7. 完成文本选中、颜色选择、高亮持久化与回显。
8. 完成局部分析 API、搜索增强、线程保存、右侧详情面板。
9. 完成全局分析 API、分组卡片展示、折叠/保存能力。
10. 完成线程追问对话与历史消息展示。
11. 补充测试、错误态、空态、重试逻辑与基础文档。

## Verification Steps

执行阶段完成后，应按以下步骤验证：

1. 安装依赖并成功启动本地开发服务器。
2. 完成数据库迁移，确认 SQLite 文件生成成功。
3. 上传文本型 PDF，确认能看到段落级双语对照。
4. 上传扫描件 PDF，确认 OCR 兜底链路可用，至少能产出可读文本。
5. 选中文本并设置不同颜色，确认下划线显示与刷新后持久化。
6. 触发局部分析，确认右侧面板展示结构化分析结果。
7. 点击已存在高亮，确认能重新打开对应分析线程。
8. 触发全局分析，确认各分析分组支持折叠与展开。
9. 在局部线程和全局线程中分别追问，确认对话可连续保存。
10. 重启应用后重新进入同一论文，确认论文、分析、对话、折叠状态仍存在。
