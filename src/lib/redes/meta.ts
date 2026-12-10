// O mínimo da Graph API da Meta que a coleta de Instagram usa.

export const API_VERSION = "v21.0";

/** `META_ACCESS_TOKEN` aceita vários tokens, separados por vírgula, ponto e vírgula ou espaço. */
export function tokensDaMeta(bruto: string | undefined | null): string[] {
  return [...new Set((bruto ?? "").split(/[,;\s]+/).map((t) => t.trim()).filter(Boolean))];
}
