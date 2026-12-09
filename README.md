# Folio · 私人书房

Folio 是一个本地运行的个人电子书管理与在线阅读网站。前端、后端和 MySQL 数据库在同一个项目中，上传的原始文件保存在 `books/`，图书信息、收藏、阅读进度、历史、书签和阅读设置保存在 MySQL 中。

项目不含登录或账户体系，定位是单用户私人阅读器。

## 一键使用

运行环境：

- Windows 10/11
- Node.js 20 或更高版本
- MySQL 8（默认服务名 `MySQL80`）

首次使用：

1. 双击 `setup.bat`。
2. 按照提示输入 MySQL 主机、端口、用户名和密码。
3. 脚本会安装依赖、创建 `ebook_library` 数据库和全部数据表，并检查连接。

以后每次使用：

1. 双击 `start.bat`。
2. 脚本会检查并启动 MySQL，启动 Node.js 服务，等待健康检查通过，然后打开 [http://localhost:3000](http://localhost:3000)。
3. 使用完毕后双击 `stop.bat`。它只关闭 Folio 的 Node.js 服务，不会关闭 MySQL，也不会删除数据库、图书文件或阅读设置。

关闭启动窗口不会终止后台网站服务。再次运行 `start.bat` 时，如果网站已经运行，脚本不会重复启动进程，只会打开浏览器。

## 支持格式

| 格式 | 阅读方式 |
| --- | --- |
| EPUB | 浏览器端 epub.js 解析，支持目录、CFI 阅读进度与滚动阅读 |
| PDF | 浏览器端 PDF.js 逐页渲染，使用 Canvas 纵向显示 |
| TXT | 服务端按 UTF-8 读取，前端按段落和章节标题排版 |
| MOBI / AZW / AZW3 | 内置 MOBI/KF8 浏览器解析器，无需额外软件 |

如果安装了 Calibre，服务端会在上传 MOBI、AZW、AZW3 时尝试转换为 EPUB，以获得更好的排版兼容性。未安装 Calibre 时会自动使用内置解析器，不影响阅读。

```ini
CALIBRE_PATH=C:\Program Files\Calibre2\ebook-convert.exe
```

DRM 加密的 Kindle 电子书不会被绕过或解密。

## 主要功能

- 批量拖拽上传 EPUB、PDF、MOBI、AZW、AZW3 和 UTF-8 TXT。
- 文件扩展名、文件头、最大 50 MB、最多 10 个文件的校验。
- EPUB 与 MOBI/KF8 元数据和 EPUB 封面提取。
- 编辑书名、作者、分类与简介。
- 下载原始电子书。
- 删除图书时级联删除关联记录，并同步移除原始文件、转换文件和封面。
- 收藏、取消收藏与收藏列表。
- 阅读历史、最后章节、阅读进度和继续阅读。
- EPUB CFI、PDF 页码、TXT/MOBI 滚动位置持久化。
- 目录、书签添加与删除。
- 纸张、暖褐、夜间、雾青主题。
- 字体、字号、行距、页面宽度、文字颜色和背景颜色调整。
- 全屏阅读和设置持久化。
- 可拖动、可自由放置的资料 Agent 悬浮球与资料窗口。
- 维基百科中文/英文实时搜索、摘要、详情与原文链接。
- 响应式桌面与移动端布局。

## 配置

真实配置保存在项目根目录的 `.env`，已被 `.gitignore` 排除。可参考 [.env.example](./.env.example)。

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=你的密码
DB_NAME=ebook_library
DB_SERVICE=MySQL80

PORT=3000
HOST=127.0.0.1
UPLOAD_MAX_BYTES=52428800

CALIBRE_PATH=
WIKI_PROXY=
```

### 维基百科代理

如果所在网络无法直接访问维基百科，给 `WIKI_PROXY` 配置本地 HTTP 代理。例如：

```ini
WIKI_PROXY=http://127.0.0.1:7890
```

修改 `.env` 后执行一次 `stop.bat`，再运行 `start.bat`。

## 数据库

建库建表脚本位于 [database/schema.sql](./database/schema.sql)，包含：

- `books`
- `favorites`
- `reading_progress`
- `reading_history`
- `bookmarks`
- `reading_settings`

关联数据使用外键 `ON DELETE CASCADE`。图书文件会先移入 `books/.trash` 隔离目录，数据库删除成功后再清理，避免数据库和文件状态不一致。

## REST API

所有接口均以 `/api` 开头：

| 方法 | 地址 | 功能 |
| --- | --- | --- |
| GET | `/api/health` | 服务、数据库和阅读能力检查 |
| GET/POST | `/books` | 图书列表与批量上传 |
| GET/PATCH/DELETE | `/books/:id` | 详情、编辑和删除 |
| GET | `/books/:id/file` | 阅读文件流 |
| GET | `/books/:id/download` | 下载原始文件 |
| GET | `/books/:id/cover` | 获取封面 |
| GET | `/books/:id/text` | TXT 文本内容 |
| PUT/DELETE | `/books/:id/favorite` | 收藏与取消收藏 |
| GET | `/favorites` | 收藏列表 |
| GET/PUT | `/books/:id/progress` | 阅读进度 |
| GET/POST | `/books/:id/bookmarks` | 书签列表与添加 |
| DELETE | `/bookmarks/:id` | 删除书签 |
| GET | `/history` | 阅读历史 |
| GET/PUT | `/settings` | 阅读设置 |
| GET | `/wiki/search?q=&lang=` | 维基百科搜索 |
| GET | `/wiki/page?title=&lang=` | 维基百科详情 |

数据库查询全部使用 mysql2 参数化绑定。

## 项目结构

```text
ebook-library/
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   ├── favicon.svg
│   └── vendor/mobi-parser.mjs
├── backend/
│   ├── server.js
│   ├── routes/
│   ├── controllers/
│   ├── services/
│   ├── config/
│   ├── middleware/
│   ├── scripts/
│   └── package.json
├── books/
├── database/schema.sql
├── scripts/
├── setup.bat
├── start.bat
├── stop.bat
├── .env.example
└── README.md
```

## 命令排查

检查数据库连接：

```powershell
cd backend
node scripts\ping-db.js
```

后端日志：

```text
logs/backend.out.log
logs/backend.err.log
```

如果 `start.bat` 提示端口被占用或数据库连接失败，它会停止启动并显示原因，不会在服务未就绪时打开网站。
