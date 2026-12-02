export type MysqlPoolConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  connectionLimit: number;
};

/**
 * Prefer discrete DATABASE_* vars when present; otherwise parse DATABASE_URL / DATABASE.
 * Handles passwords that contain `@`, `*`, etc. (uses last `@` as host delimiter).
 */
export function getMysqlConfig(): MysqlPoolConfig {
  const host = process.env.DATABASE_HOST ?? process.env.DB_HOST;
  const user = process.env.DATABASE_USER ?? process.env.DB_USER;
  const password = process.env.DATABASE_PASSWORD ?? process.env.DB_PASSWORD;
  const database = process.env.DATABASE_NAME ?? process.env.DB_NAME;
  const portRaw = process.env.DATABASE_PORT ?? process.env.DB_PORT;

  if (host && user && database) {
    return {
      host,
      port: Number(portRaw || 3306),
      user,
      password: password ?? "",
      database,
      connectionLimit: 5,
    };
  }

  const urlString =
    process.env.DATABASE_URL && !process.env.DATABASE_URL.startsWith("file:")
      ? process.env.DATABASE_URL
      : process.env.DATABASE;

  if (!urlString || urlString.startsWith("file:")) {
    throw new Error(
      "MySQL is required. Set DATABASE_URL=mysql://user:pass@host:3306/dbname (or DATABASE), or set DATABASE_HOST/USER/PASSWORD/NAME.",
    );
  }

  return parseMysqlUrl(urlString);
}

function parseMysqlUrl(urlString: string): MysqlPoolConfig {
  const match = urlString.match(/^mysql(?:\d)?:\/\/([^/?#]+)(\/[^?]*)?(?:\?.*)?$/i);
  if (!match) {
    throw new Error("DATABASE_URL must be a mysql:// connection string.");
  }

  const authority = match[1]!;
  const path = match[2] ?? "";
  const at = authority.lastIndexOf("@");
  if (at === -1) {
    throw new Error("DATABASE_URL is missing credentials or host.");
  }

  const creds = authority.slice(0, at);
  const hostPort = authority.slice(at + 1);
  const colon = creds.indexOf(":");
  const user = decodeURIComponent(colon === -1 ? creds : creds.slice(0, colon));
  const password = decodeURIComponent(colon === -1 ? "" : creds.slice(colon + 1));

  const [host, portPart] = hostPort.split(":");
  if (!host) {
    throw new Error("DATABASE_URL is missing host.");
  }

  const database = decodeURIComponent(path.replace(/^\//, "").split("/")[0] ?? "");
  if (!database) {
    throw new Error("DATABASE_URL is missing database name.");
  }

  return {
    host,
    port: Number(portPart || 3306),
    user,
    password,
    database,
    connectionLimit: 5,
  };
}
