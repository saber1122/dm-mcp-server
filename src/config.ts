import { z } from "zod";
import * as fs from "fs";
import * as path from "path";

export const DmConfigSchema = z.object({
  jarPath: z.string().optional().describe("达梦 JDBC JAR 文件路径，可省略以自动查找"),
  host: z.string().default("127.0.0.1"),
  port: z.number().default(5236),
  database: z.string().default("DAMENG"),
  username: z.string(),
  password: z.string(),
  schema: z.string().optional(),
  /** JAVA_HOME 路径，指向 JDK 根目录（非 bin/ 子目录）。不设置则依赖环境变量 */
  javaHome: z.string().optional(),
  jdbcParams: z
    .record(z.string())
    .optional()
    .describe(
      "JDBC 连接参数 key-value，常用: compatibleMode, characterEncoding, " +
      "useUnicode, useSSL, tinyInt1isBit, serverTimezone, clobAsString 等"
    ),
  connectionPool: z
    .object({
      min: z.number().default(1),
      max: z.number().default(10),
      idleTimeoutMs: z.number().default(30000),
    })
    .optional(),
});

export const PermissionConfigSchema = z.object({
  mode: z.enum(["readonly", "readwrite", "ddl", "admin"]).default("readonly"),
  allowedSchemas: z.array(z.string()).optional(),
  blockedTables: z.array(z.string()).optional(),
  maxResultRows: z.number().default(500),
  enableExplain: z.boolean().default(true),
  requireConfirmForDDL: z.boolean().default(true),
});

export const ServerConfigSchema = z.object({
  name: z.string().default("dm-mcp"),
  version: z.string().default("1.0.0"),
  logLevel: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export const ConfigSchema = z.object({
  dm: DmConfigSchema,
  permission: PermissionConfigSchema,
  server: ServerConfigSchema.optional(),
});

export type DmConfig = z.infer<typeof DmConfigSchema>;
export type PermissionConfig = z.infer<typeof PermissionConfigSchema>;
export type ServerConfig = z.infer<typeof ServerConfigSchema>;
export type Config = z.infer<typeof ConfigSchema>;

/**
 * 加载配置文件，自动将 jarPath/javaHome 等相对路径转为绝对路径
 * 相对路径基于配置文件所在目录解析
 */
export function loadConfig(configPath: string, overrides?: { dm?: Record<string, unknown>; permission?: Record<string, unknown> }): Config {
  const resolved = path.resolve(configPath);

  if (!fs.existsSync(resolved)) {
    throw new Error(`配置文件不存在: ${resolved}`);
  }

  const raw = JSON.parse(fs.readFileSync(resolved, "utf-8"));
  const configDir = path.dirname(resolved);

  // 将 jarPath 和 javaHome 中的相对路径转为绝对路径（相对于配置文件所在目录）
  if (raw.dm) {
    if (raw.dm.jarPath && !path.isAbsolute(raw.dm.jarPath)) {
      raw.dm.jarPath = path.resolve(configDir, raw.dm.jarPath);
    }
    if (raw.dm.javaHome && !path.isAbsolute(raw.dm.javaHome)) {
      raw.dm.javaHome = path.resolve(configDir, raw.dm.javaHome);
    }
  }

  if (overrides) {
    raw.dm = { ...(raw.dm ?? {}), ...(overrides.dm ?? {}) };
    raw.permission = { ...(raw.permission ?? {}), ...(overrides.permission ?? {}) };
  }

  const parsed = ConfigSchema.safeParse(raw);

  if (!parsed.success) {
    const errors = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`配置文件校验失败:\n${errors}`);
  }

  return parsed.data;
}

/**
 * 将 jdbcParams 拼接为 JDBC URL querystring
 * 排除 user / password / schema（这些通过 Properties 传入）
 */
export function buildJdbcUrl(config: DmConfig): string {
  const excluded = new Set(["user", "password", "schema"]);
  const params = Object.entries(config.jdbcParams ?? {})
    .filter(([k]) => !excluded.has(k))
    .map(
      ([k, v]) =>
        `${encodeURIComponent(k)}=${encodeURIComponent(v)}`
    )
    .join("&");

  return `jdbc:dm://${config.host}:${config.port}${
    params ? "?" + params : ""
  }`;
}

/**
 * 返回脱敏 JDBC URL（用于调试展示）
 */
export function getDisplayJdbcUrl(config: DmConfig): string {
  const excluded = new Set(["user", "password", "schema"]);
  const entries = Object.entries(config.jdbcParams ?? {}).filter(
    ([k]) => !excluded.has(k)
  );
  const qs = entries.map(([k, v]) => `${k}=${v}`).join("&");

  return `jdbc:dm://${config.host}:${config.port}?${
    qs ? qs + "&" : ""
  }schema=${config.schema ?? ""}`;
}
