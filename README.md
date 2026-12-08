# DM MCP Server

达梦数据库 MCP Server，基于达梦官方 JDBC JAR 包。支持 **Claude Code、Cursor、VS Code (Copilot)、Windsurf** 等主流 AI 编程工具。

## 特性

- 标准 MCP 协议 (`@modelcontextprotocol/sdk`)，`stdio` 传输，兼容所有 MCP 客户端
- 通过 `java-bridge` 加载 JDBC 驱动，优先使用本地驱动，缺省时使用随包驱动；需要本地 Java 运行时
- `jdbcParams` 支持任意 JDBC 连接参数（`compatibleMode=mysql` 等）
- 四级权限模型：`readonly` → `readwrite` → `ddl` → `admin`
- 13 个 MCP 工具覆盖查询、DML、DDL、元数据、事务、诊断
- **自动查找项目根目录的 `dm-mcp-config.json`**，配置极简

## 首选：让智能体安装和验证

在需要连接达梦数据库的业务项目中打开 Codex、Claude Code、Hermes Agent、WorkBuddy 或其他支持本地 stdio MCP 的智能体，将下面的指令完整发送给它。智能体会先识别实际使用的客户端和运行环境，再选择接入方式；若缺少数据库信息或环境依赖，会说明需要你提供的内容。

```text
请在当前项目安装并配置 DM MCP Server，完成只读初步测试。
项目地址：https://github.com/saber1122/dm-mcp-server

1. 检查当前项目、正在使用的客户端、已有 MCP 注册和数据库配置；保留现有项目改动，不覆盖其他服务或擅自改变已有权限。确认 Node.js、npx 及与当前系统和架构匹配的 Java 运行时可用，Java 需要 9 或更高版本，推荐 17；当前版本尚未随包提供 Java，缺少时说明如何安装或提供本机路径。优先使用 npx -y dm-mcp-server 启动服务，不预先全局安装：客户端注册时 command 为 npx，args 为 ["-y", "dm-mcp-server", "--config", "数据库配置的绝对路径"]。Java 优先使用 dm.javaHome，再使用 JAVA_HOME，然后查找系统 PATH；仅在需要时通过客户端 env.JAVA_HOME 或数据库配置中的 dm.javaHome 指定实际路径，不要照搬其他机器的路径。
2. 优先复用已有 DM MCP 数据库配置；若不存在，参照仓库 config.example.json 和 README 的完整配置示例，在项目根目录准备 dm-mcp-config.json，不要生成只有少数字段的简化配置。逐项核对可选的 dm.jarPath、javaHome（或 JAVA_HOME）、host、port、database、username、password、schema、jdbcParams、connectionPool，以及 permission 和 server 的配置；保留已有明确配置和实际需要的 JDBC 参数、权限规则。未指定 dm.jarPath 时，支持此功能的版本会优先查找已知本地达梦安装路径，再使用随包驱动；本机有匹配数据库版本的驱动时可显式指定。检查实际安装版本及其包内容，不要假定已发布的 npm 包包含随包驱动。显式配置的驱动或 Java 路径无效会报错，应报告并修正路径，不要悄悄删除配置或回退。schema、JDBC 参数及权限白名单等必须根据实际环境确定，不要照搬示例值或自行发明；不适用的可选项可省略，并在报告中说明。新配置默认 readonly。可只读检查项目已有数据源配置寻找线索，但要区分环境、数据源和加密凭据；数据库目标不明确时向我确认，不要猜测、解密或直接复制无法确认的凭据。host、username、password 等为空或占位符时不能算配置完成；缺少信息时先完成无关步骤，再明确列出待补字段。密码请通过本地私有配置提供，不要输出到对话、日志、命令行或客户端注册文件。检查含密码配置是否被 Git 忽略；不要覆盖现有配置或改动 Git 跟踪状态。
3. 根据实际客户端、版本和官方文档确认 MCP 的注册方式及配置作用范围，优先使用支持的项目级配置。Codex 可用 .codex/config.toml，Claude Code 可用 .mcp.json；Hermes Agent 通常使用 ~/.hermes/config.yaml 的 mcp_servers；WorkBuddy 请检查实际版本的连接器设置和配置位置，常见配置文件为 ~/.workbuddy/mcp.json。其他客户端也按实际支持的方式配置，不要猜测路径或格式。若只能使用用户级配置，说明它可能影响其他项目以及固定数据库配置路径的影响；权限或界面操作受限时给出具体操作步骤。只配置当前客户端，除非我要求配置其他客户端。合并现有配置，不覆盖其他条目；使用 --config 显式指定数据库配置绝对路径，检查配置文件移动后 JAR 和 JDK 的相对路径。
4. 验证配置格式和客户端注册，启动服务并通过 MCP 握手和工具列表确认服务可用；再调用服务提供的 dm_query 工具（客户端可能添加名称前缀），执行不访问业务表的只读 SQL（例如 SELECT 1 FROM DUAL），检查结果及 isError。若 npx 方式因包获取或启动方式失败，记录原因后尝试 npm 安装并使用已安装的 dm-mcp-server 可执行文件注册，再重复验证；不要假定 npm 包已发布。若 npm 包不可用，可使用现有本地安装或从上述仓库安装。JDK、驱动、数据库连接等与启动方式无关的问题应先定位，不要仅靠切换安装方式掩盖。不要执行写入、DDL 或更改数据库权限。若当前会话无法加载新注册的服务，使用临时 MCP 客户端验证，或说明需要重启、信任项目或批准服务；不能把注册成功当成数据库连接成功，也不能把临时客户端验证当成当前客户端已加载服务。
5. 汇报改动文件、实际使用的包版本、驱动和 Java 来源、配置字段检查结果、启动和只读查询的实际结果、未完成的步骤及原因；区分必需值缺失和可选字段未设置。不要泄露凭据。若遇到依赖、网络、权限、系统兼容或数据库连接问题，说明具体阻塞和下一步，不要声称未运行的测试已通过。
```

智能体需要本机可访问的数据库连接信息和 Java 运行时；可选用本地达梦 JDBC 驱动，未指定时使用本地已知安装路径或随包驱动；不同客户端可能要求重启或对项目级 MCP 服务进行信任和授权。服务启动时加载 JAR，数据库在首次调用工具时才连接，因此启动成功并不代表数据库查询成功。

优先使用 `npx` 运行 npm 包，失败时再尝试 `npm install` 安装后运行；两者都可能需要访问 npm 包源。示例中的 `JAVA_HOME` 应替换为当前机器的 JDK 路径。

支持 `mcpServers` 格式的客户端可参考以下注册示例（Codex、Hermes 等客户端请使用各自的配置格式）：

```json
{
  "mcpServers": {
    "dm-mcp": {
      "command": "npx",
      "args": ["-y", "dm-mcp-server", "--config", "/absolute/path/to/project/dm-mcp-config.json"],
      "env": {
        "JAVA_HOME": "/path/to/jdk/home"
      }
    }
  }
}
```

Hermes 和 WorkBuddy 的配置入口及作用范围可能随版本变化，分别参考 [Hermes MCP 文档](https://hermesagent.com/docs/user-guide/features/mcp) 和 [WorkBuddy MCP 接入说明](https://developer.cloud.tencent.com/article/2698011)。如果客户端仅支持图形界面配置，智能体可以准备配置内容并引导用户完成操作。

## 快速开始

### 1. 安装

```bash
# 方式一：从 npm 安装（发布后）
npm install -g dm-mcp-server

# 方式二：本地开发
cd dm-mcp-server
npm install
npm run build
npm link
```

### 2. 创建配置文件

在**项目根目录** `.claude/config.json` 中配置（Claude Code 推荐方式）：

```json
{
  "dm": {
    "host": "192.168.1.100",
    "port": 5236,
    "database": "DAMENG",
    "username": "SYSDBA",
    "password": "your_password",
    "schema": "PROD",
    "jdbcParams": {
      "compatibleMode": "mysql",
      "characterEncoding": "UTF-8"
    }
  },
  "permission": {
    "mode": "readonly"
  }
}
```

> `jarPath` 和 `javaHome` 可省略；配置时支持**相对路径**（相对于配置文件所在目录），也支持绝对路径。

**必填字段**：

| 字段 | 说明 |
|------|------|
| `dm.jarPath` | 可选；达梦 JDBC 驱动路径，省略时自动查找 |
| `dm.host` | 数据库地址 |
| `dm.port` | 端口号，默认 `5236` |
| `dm.username` | 用户名 |
| `dm.password` | 密码 |
| `permission.mode` | 权限模式：`readonly` / `readwrite` / `ddl` / `admin` |

### 3. 接入 AI 编程工具

**最简配置 — 所有工具通用**：

```json
{
  "mcpServers": {
    "dm-database": {
      "command": "npx",
      "args": ["-y", "dm-mcp-server"],
      "env": {
        "JAVA_HOME": "/path/to/jdk/home"
      }
    }
  }
}
```

> 不需要指定配置文件路径！MCP Server 会自动在 `.claude/` 目录下查找配置文件。
> `JAVA_HOME` 也可以写在配置文件的 `dm.javaHome` 字段中。

---

## Claude Code 接入

### 最简方式（推荐）

```bash
# 项目级别
claude mcp add dm-mcp \
  --scope project \
  -e JAVA_HOME=/path/to/jdk/home \
  -- npx -y dm-mcp-server

# 全局（所有项目）
claude mcp add dm-mcp \
  --scope user \
  -e JAVA_HOME=/path/to/jdk/home \
  -- npx -y dm-mcp-server
```

### 项目 `.mcp.json`

```json
{
  "mcpServers": {
    "dm-database": {
      "command": "npx",
      "args": ["-y", "dm-mcp-server"],
      "env": {
        "JAVA_HOME": "/path/to/jdk/home"
      }
    }
  }
}
```

### 自定义配置文件路径

```json
{
  "mcpServers": {
    "dm-database": {
      "command": "npx",
      "args": ["-y", "dm-mcp-server", "--config", "./my-config.json"],
      "env": {
        "JAVA_HOME": "/path/to/jdk/home"
      }
    }
  }
}
```

详细说明见 [examples/claude-code/](examples/claude-code/)

---

## Cursor 接入

项目根目录创建 `.cursor/mcp.json`：

```json
{
  "mcpServers": {
    "dm-database": {
      "command": "npx",
      "args": ["-y", "dm-mcp-server"],
      "env": {
        "JAVA_HOME": "/path/to/jdk/home"
      }
    }
  }
}
```

详细说明见 [examples/cursor/](examples/cursor/)

---

## VS Code (GitHub Copilot) 接入

编辑 VS Code `settings.json`（`Cmd+,` → 搜索 `mcp`）：

```json
{
  "mcp": {
    "servers": {
      "dm-database": {
        "command": "npx",
        "args": ["-y", "dm-mcp-server"],
        "env": {
          "JAVA_HOME": "/path/to/jdk/home"
        }
      }
    }
  }
}
```

详细说明见 [examples/vscode/](examples/vscode/)

---

## Windsurf 接入

项目根目录创建 `.windsurf/mcp.json`：

```json
{
  "mcpServers": {
    "dm-database": {
      "command": "npx",
      "args": ["-y", "dm-mcp-server"],
      "env": {
        "JAVA_HOME": "/path/to/jdk/home"
      }
    }
  }
}
```

---

## 配置查找规则

不传 `--config` 时，MCP Server 按以下顺序查找配置文件：

1. 命令行参数 `--config` 指定的路径
2. 环境变量 `DM_MCP_CONFIG` 指定的路径
3. `.claude/dm-mcp-config.json`
4. `.claude/config.json`
5. 当前目录 `dm-mcp-config.json`
6. 当前目录 `config.json`

配置文件中的 `jarPath` 和 `javaHome` 支持相对路径（相对于配置文件所在目录）。

---

## 全命令行模式（无需配置文件）

适合不想创建配置文件的场景：

```bash
claude mcp add dm-mcp -- \
  npx -y dm-mcp-server \
  --jar /opt/dmdbms/drivers/jdbc/DmJdbcDriver18.jar \
  --host 192.168.1.100 \
  --port 5236 \
  --user SYSDBA \
  --password 'your_password' \
  --schema PROD \
  --mode readwrite
```

### 命令行参数

| 参数 | 缩写 | 说明 |
|------|------|------|
| `--config` | `-c` | 配置文件路径（支持相对路径） |
| `--jar` | | JDBC JAR 文件路径 |
| `--host` | | 数据库主机 |
| `--port` | | 端口号 |
| `--database` | `-d` | 数据库名 |
| `--user` | `-u` | 用户名 |
| `--password` | `-p` | 密码 |
| `--schema` | `-s` | 默认 Schema |
| `--mode` | `-m` | 权限模式 |

---

## 工具清单

| 工具 | 权限 | 说明 |
|------|------|------|
| `dm_query` | readonly+ | 执行 SELECT，自动限制行数 |
| `dm_execute` | readwrite+ | 执行 DML（INSERT/UPDATE/DELETE） |
| `dm_execute_prepared` | readwrite+ | 参数化执行（防 SQL 注入） |
| `dm_describe` | readonly+ | 查询表结构（字段、类型、索引） |
| `dm_list_tables` | readonly+ | 列举表/视图，支持模糊匹配 |
| `dm_list_schemas` | readonly+ | 列举所有 schema |
| `dm_explain` | readonly+ | SQL 执行计划分析 |
| `dm_create_table` | ddl+ | 建表（自动注入 IF NOT EXISTS） |
| `dm_drop_table` | ddl+ | 删表（需二次确认） |
| `dm_ddl_execute` | ddl+ | 执行其他 DDL |
| `dm_transaction` | readwrite+ | 事务控制（begin/commit/rollback） |
| `dm_admin_execute` | admin | GRANT/REVOKE/存储过程 |
| `dm_connection_info` | readonly+ | 连接诊断信息 |

---

## JDBC 参数说明

通过 `jdbcParams` 配置任意 JDBC 连接参数：

```json
{
  "jdbcParams": {
    "compatibleMode": "mysql",
    "characterEncoding": "UTF-8",
    "useUnicode": "true",
    "useSSL": "false",
    "tinyInt1isBit": "false",
    "serverTimezone": "Asia/Shanghai",
    "clobAsString": "true"
  }
}
```

| 参数 | 说明 |
|------|------|
| `compatibleMode` | 兼容模式：`mysql` / `oracle` |
| `characterEncoding` | 字符集：`UTF-8` |
| `useUnicode` | 启用 Unicode：`true` |
| `useSSL` | 启用 SSL：`false` |
| `tinyInt1isBit` | TINYINT(1) 映射为 BIT：`false`（保持数字） |
| `serverTimezone` | 时区：`Asia/Shanghai` |
| `clobAsString` | CLOB 返回字符串：`true` |

---

## 权限模型

```
admin（最高）
  └── ddl
        └── readwrite
              └── readonly（最低）
```

权限递进继承。配置 `"mode": "readonly"` 时，所有 DML/DDL 操作会被拦截。

额外控制：
- `allowedSchemas` — 白名单，仅允许访问指定 Schema
- `blockedTables` — 黑名单，禁止访问指定表
- `maxResultRows` — SELECT 最大返回行数
- `requireConfirmForDDL` — DDL 操作是否需要二次确认表名

---

## 项目结构

```
dm-mcp-server/
├── src/
│   ├── index.ts              # 入口 + CLI 参数解析
│   ├── config.ts             # 配置 schema (zod) + 相对路径解析
│   ├── permission.ts         # 四级权限控制器
│   ├── db/
│   │   └── connection.ts     # JDBC 连接 (java-bridge)
│   └── tools/
│       ├── query.ts          # dm_query
│       ├── execute.ts        # dm_execute / dm_execute_prepared
│       ├── describe.ts       # dm_describe
│       ├── list.ts           # dm_list_tables / dm_list_schemas
│       ├── explain.ts        # dm_explain
│       ├── ddl.ts            # dm_create_table / dm_drop_table / dm_ddl_execute
│       ├── transaction.ts    # dm_transaction
│       ├── admin.ts          # dm_admin_execute
│       └── connection_info.ts # dm_connection_info
├── examples/                 # 各 AI 工具配置示例
│   ├── claude-code/
│   ├── cursor/
│   ├── vscode/
│   └── windsurf/
├── config.example.json       # 配置模板
├── package.json
├── tsconfig.json
└── README.md
```

## License

MIT
