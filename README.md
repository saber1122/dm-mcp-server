# DM MCP Server

达梦数据库 MCP Server，基于达梦官方 JDBC JAR 包。可供支持本地 stdio MCP 的智能体客户端接入，例如 **Codex、Claude Code、Hermes Agent、WorkBuddy、Cursor、VS Code (Copilot)、Windsurf**；实际可用性取决于客户端版本和运行环境。

## 特性

- 标准 MCP 协议 (`@modelcontextprotocol/sdk`)，`stdio` 传输，兼容所有 MCP 客户端
- 通过 `java-bridge` 动态加载达梦 JDBC 驱动，支持本地驱动优先与随包驱动回退；当前仍需要本机 Java 运行时
- `jdbcParams` 支持任意 JDBC 连接参数（`compatibleMode=mysql` 等）
- 四级权限模型：`readonly` → `readwrite` → `ddl` → `admin`
- 13 个 MCP 工具覆盖查询、DML、DDL、元数据、事务、诊断
- 支持显式指定数据库配置文件，也可按优先级从当前工作目录自动查找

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

智能体需要本机可访问的数据库连接信息和 Java 运行时；可选用本地达梦 JDBC 驱动，未指定时使用本地已知安装路径或随包驱动；不同客户端可能要求重启或对项目级 MCP 服务进行信任和授权。服务启动时加载 JAR，数据库在首次调用工具时才连接，因此启动成功并不代表数据库查询成功。

优先使用 `npx` 运行 npm 包，失败时再尝试 `npm install` 安装后运行；两者都可能需要访问 npm 包源。示例中的 `JAVA_HOME` 应替换为当前机器的 JDK 路径。

支持 `mcpServers` 格式的客户端可参考以下注册示例（Codex、Hermes 等客户端请使用各自的配置格式）：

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

## 手动安装

### 1. 选择启动方式

优先使用下方客户端示例中的 `npx -y dm-mcp-server`。如果包获取或启动方式失败，再尝试安装后使用 `dm-mcp-server` 命令：

```bash
# 备用方式：从 npm 全局安装（需要包已发布）
npm install -g dm-mcp-server

# 源码方式：本地开发
cd dm-mcp-server
npm install
npm run build
npm link
```

### 2. 创建配置文件

在业务项目根目录创建 `dm-mcp-config.json`。这是 DM MCP Server 的数据库配置，可供多个客户端共用，不是客户端的 MCP 注册文件：

```json
{
  "dm": {
    "host": "192.168.1.100",
    "port": 5236,
    "database": "DAMENG",
    "username": "SYSDBA",
    "password": "your_password",
    "schema": "YOUR_SCHEMA",
    "jdbcParams": {},
    "connectionPool": {
      "min": 1,
      "max": 10,
      "idleTimeoutMs": 30000
    }
  },
  "permission": {
    "mode": "readonly",
    "blockedTables": [],
    "maxResultRows": 500,
    "enableExplain": true,
    "requireConfirmForDDL": true
  },
  "server": {
    "name": "dm-mcp",
    "version": "1.0.0",
    "logLevel": "info"
  }
}
```

> `jarPath` 和 `javaHome` 均可省略；如配置，支持**相对路径**（相对于配置文件所在目录），也支持绝对路径。

以上是字段较完整的示例，并非可直接连接的配置。`schema` 和 `jdbcParams` 根据实际数据库配置；无需限制 Schema 时不要添加空的 `allowedSchemas` 白名单，确有需要时填写允许访问的 Schema 列表。其他可选配置和 JDBC 参数示例见 [config.example.json](config.example.json)，其中示例值须按实际环境核对，不能原样套用。当前版本声明了 `connectionPool` 配置，但连接实现没有使用它管理连接池，填写该项不会启用连接池。

**必填字段**：

| 字段 | 说明 |
|------|------|
| `dm.jarPath` | 可选；达梦 JDBC JAR 文件路径，显式配置无效时会报错 |
| `dm.host` | 数据库地址；省略时默认 `127.0.0.1`，实际目标须确认 |
| `dm.port` | 端口号；省略时默认 `5236` |
| `dm.username` | 用户名 |
| `dm.password` | 密码 |
| `permission` | 权限配置对象；`mode` 默认 `readonly`，也支持 `readwrite` / `ddl` / `admin` |

### 3. 接入 AI 编程工具

客户端注册配置负责启动 MCP Server；上面的数据库配置负责连接数据库和设置权限。不同客户端的注册格式不同，但可以通过 `--config` 指向同一份数据库配置。以下 `/absolute/path/to/project` 是占位路径，使用时请替换为业务项目的实际绝对路径。

数据库配置含密码，请在**业务项目**的 `.gitignore` 中加入 `dm-mcp-config.json`，并避免提交实际凭据。配置文件若已被 Git 跟踪，仅添加忽略规则不会停止跟踪，请先妥善处理已有记录。

## Codex 接入

在受信任的业务项目中创建或合并 `.codex/config.toml`：

```toml
[mcp_servers.dm-mcp]
command = "npx"
args = ["-y", "dm-mcp-server", "--config", "/absolute/path/to/project/dm-mcp-config.json"]
```

也可使用 [Codex 示例](examples/codex/config.toml)。项目级配置需要项目被 Codex 信任；在业务项目目录运行 `codex mcp list` 和 `codex mcp get dm-mcp` 检查注册，再在 Codex 中检查服务状态。若项目级配置未生效，请先检查项目信任状态。也可在用户级 `~/.codex/config.toml` 注册，但固定的绝对路径将指向同一个项目的数据库配置。

## Claude Code 接入

在业务项目根目录创建或合并 `.mcp.json`：

```json
{
  "mcpServers": {
    "dm-mcp": {
      "command": "npx",
      "args": ["-y", "dm-mcp-server", "--config", "/absolute/path/to/project/dm-mcp-config.json"]
    }
  }
}
```

也可在业务项目目录运行：

```bash
claude mcp add --scope project dm-mcp -- npx -y dm-mcp-server --config /absolute/path/to/project/dm-mcp-config.json
claude mcp list
claude mcp get dm-mcp
```

项目级 `.mcp.json` 在交互式 Claude Code 中可能需要信任项目并批准服务；检查连接状态后再调用工具。不要把数据库密码写进 `.mcp.json`。详细说明和示例见 [examples/claude-code/](examples/claude-code/)。

`dm.javaHome` 可写在共用的数据库配置中；若未设置，依次使用启动环境中的 `JAVA_HOME`、系统 PATH 中的 Java。显式配置无效时会报错。当前发行包尚未包含 Java 运行时，必须使用本地 Java 9 或更高版本（推荐 Java 17）；支持 JDK 根目录或 `bin` 目录。

## 其他客户端接入

Cursor、Windsurf 的项目注册文件分别为 `.cursor/mcp.json`、`.windsurf/mcp.json`；VS Code 的 `settings.json` 使用 `mcp.servers`。它们也可使用相同的 `npx` 参数和绝对路径。参见 [Cursor 示例](examples/cursor/)、[VS Code 示例](examples/vscode/mcp.json) 和 [Windsurf 示例](examples/windsurf/mcp.json)。

## 配置查找规则

服务根据启动进程的**当前工作目录**解析相对的 `--config` 和 `DM_MCP_CONFIG` 路径；该目录不一定是业务项目根目录。配置来源按以下顺序选取：

1. 命令行参数 `--config`
2. 环境变量 `DM_MCP_CONFIG`
3. 当前工作目录下的 `.claude/dm-mcp-config.json`
4. 当前工作目录下的 `.claude/config.json`
5. 当前工作目录下的 `dm-mcp-config.json`
6. 当前工作目录下的 `config.json`

因此现有 `.claude/` 配置仍然兼容，但如果同时存在多个候选文件，较靠前的文件会被选中。指定 `--config` 可明确使用哪一份。数据库配置中的 `dm.jarPath` 和 `dm.javaHome` 如为相对路径，则以**数据库配置文件所在目录**为基准；迁移配置文件时应重新检查这两个路径。

## ST_XZCF2026 迁移参考

当前项目的 Codex 注册文件为 `.codex/config.toml`，它显式指向 `.codex/config.json`；项目还存在 `.claude/config.json`。两份文件的内容和对应环境不一定相同，迁移前请先核对数据库地址、账号、权限和 JDK/JAR 路径，不要直接覆盖。

选定要共用的配置并在业务项目根目录保存为 `dm-mcp-config.json`，检查移动后的相对路径，再将 Codex `.codex/config.toml` 中的 `--config` 改为该文件的绝对路径；Claude Code 可按上面的 `.mcp.json` 示例注册并指向相同路径。先备份旧配置，分别验证两种客户端连接后再决定是否清理旧文件。本仓库不会自动修改该业务项目。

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
│   ├── codex/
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
