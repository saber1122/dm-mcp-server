import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * @description: 判断候选路径是否指向可读取的普通文件。
 * @param candidate: 待检查的文件路径
 * @return: 文件可读取时返回 true
 */
function isFile(candidate: string): boolean {
  try {
    fs.accessSync(candidate, fs.constants.R_OK);
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

/**
 * @description: 按显式配置、本地安装和随包文件的顺序查找达梦驱动。
 * @param configured: 用户指定的驱动路径
 * @param options: 可选的候选路径，用于隔离环境验证
 * @return: 已选驱动的绝对路径及来源
 */
export function resolveDriver(configured?: string, options: { localCandidates?: string[]; bundledPath?: string } = {}): { path: string; source: string } {
  if (configured !== undefined) {
    const resolved = path.resolve(configured);
    if (!configured.trim() || !isFile(resolved)) throw new Error(`配置的达梦 JDBC 驱动不存在或不可用: ${resolved}`);
    return { path: resolved, source: "显式配置" };
  }
  const local = options.localCandidates ?? (process.platform === "win32"
    ? ["C:\\dmdbms\\drivers\\jdbc\\DmJdbcDriver18.jar", "C:\\dmdbms\\drivers\\jdbc\\DmJdbcDriver8.jar"]
    : ["/opt/dmdbms/drivers/jdbc/DmJdbcDriver18.jar", "/opt/dmdbms/drivers/jdbc/DmJdbcDriver8.jar", "/dmdbms/drivers/jdbc/DmJdbcDriver18.jar", "/dmdbms/drivers/jdbc/DmJdbcDriver8.jar"]);
  const found = local.find(isFile);
  if (found) return { path: found, source: "本地安装" };
  const bundled = options.bundledPath ?? path.join(packageRoot, "vendor", "DmJdbcDriver18.jar");
  if (isFile(bundled)) return { path: bundled, source: "随包驱动" };
  throw new Error("未找到达梦 JDBC 驱动；请通过 dm.jarPath 或 --jar 指定驱动路径，或安装包含驱动的发行包");
}

/**
 * @description: 定位 Java 目录下的 JVM 动态库。
 * @param home: Java 安装根目录
 * @return: JVM 动态库路径；不存在时返回 undefined
 */
function findJvm(home: string): string | undefined {
  const candidates = process.platform === "win32"
    ? [path.join(home, "bin", "server", "jvm.dll"), path.join(home, "jre", "bin", "server", "jvm.dll")]
    : [path.join(home, "lib", "server", process.platform === "darwin" ? "libjvm.dylib" : "libjvm.so"), path.join(home, "jre", "lib", "server", process.platform === "darwin" ? "libjvm.dylib" : "libjvm.so")];
  return candidates.find(isFile);
}

/**
 * @description: 检查运行时版本是否满足当前 java-bridge 的最低要求。
 * @param home: Java 运行时根目录
 * @return: 可确认版本至少为 9 时返回 true
 */
function isSupportedJava(home: string): boolean {
  let version = "";
  try {
    version = /^JAVA_VERSION="?([^"\r\n]+)"?/m.exec(fs.readFileSync(path.join(home, "release"), "utf8"))?.[1] ?? "";
  } catch {
    // 某些 JDK 不提供 release 文件，使用其自身的 java 命令查询。
  }
  if (!version) {
    const java = path.join(home, "bin", process.platform === "win32" ? "java.exe" : "java");
    const result = spawnSync(java, ["-version"], { encoding: "utf8", timeout: 5000, windowsHide: true });
    version = /version "([^"]+)"/.exec(result.stderr ?? "")?.[1] ?? "";
  }
  const major = version.startsWith("1.") ? Number(version.split(".")[1]) : Number(version.split(".")[0]);
  return Number.isInteger(major) && major >= 9;
}

/**
 * @description: 从系统 PATH 中的 Java 查询真实运行时目录。
 * @return: Java 主目录；Java 不可用时返回 undefined
 */
function discoverPathJava(): string | undefined {
  const result = spawnSync("java", ["-XshowSettings:properties", "-version"], { encoding: "utf8", timeout: 5000, windowsHide: true });
  if (result.status !== 0) return undefined;
  return /(?:^|\n)\s*java\.home\s*=\s*(.+)\s*$/m.exec(result.stderr ?? "")?.[1]?.trim();
}

/**
 * @description: 解析 JVM 的根目录、动态库和来源，显式配置无效时立即报错。
 * @param configured: 配置文件指定的 Java 根目录
 * @param options: 可选的候选路径，用于隔离环境验证
 * @return: Java 目录、动态库路径及来源
 */
export function resolveJava(configured?: string, options: { envJavaHome?: string; pathJavaHome?: string; bundledHome?: string } = {}): { home: string; libPath: string; source: string } {
  const env = options.envJavaHome ?? process.env.JAVA_HOME;
  const explicit = configured !== undefined ? { value: configured, source: "dm.javaHome" } : env !== undefined ? { value: env, source: "JAVA_HOME" } : undefined;
  const normalize = (value: string) => {
    const home = path.resolve(value);
    return path.basename(home).toLowerCase() === "bin" ? path.dirname(home) : home;
  };
  if (explicit) {
    const home = normalize(explicit.value);
    const libPath = explicit.value.trim() ? findJvm(home) : undefined;
    if (!libPath) throw new Error(`${explicit.source} 不可用，找不到 JVM 动态库: ${home}`);
    if (!isSupportedJava(home)) throw new Error(`${explicit.source} 不兼容：需要 Java 9 或更高版本: ${home}`);
    return { home, libPath, source: explicit.source };
  }
  const pathHome = options.pathJavaHome ?? discoverPathJava();
  const bundled = options.bundledHome ?? path.join(packageRoot, "vendor", "jre", `${process.platform}-${process.arch}`);
  for (const candidate of [{ home: pathHome, source: "系统 PATH" }, { home: bundled, source: "随包运行时" }]) {
    if (!candidate.home) continue;
    const home = normalize(candidate.home);
    const libPath = findJvm(home);
    if (libPath && isSupportedJava(home)) return { home, libPath, source: candidate.source };
  }
  throw new Error(`未找到可用的 Java JVM (${process.platform}/${process.arch})；请设置 dm.javaHome 或 JAVA_HOME，或安装包含该平台运行时的发行包`);
}
