/**
 * 構造化ログユーティリティ
 * CloudWatch Logs で検索しやすい JSON 形式で出力する
 */

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

export type LogEntry = {
  level: LogLevel;
  message: string;
  timestamp: string;
  requestId?: string;
  [key: string]: unknown;
};

/**
 * userId を先頭4文字 + *** にマスクする
 * 個人情報をログに直接出力しないための措置
 */
export function maskUserId(userId: string): string {
  if (userId.length <= 4) return '***';
  return `${userId.slice(0, 4)}***`;
}

function log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
  const entry: LogEntry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...context,
  };
  // CloudWatch Logs は console.log の出力を収集する
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(entry));
}

export const logger = {
  debug: (message: string, context?: Record<string, unknown>) => log('DEBUG', message, context),
  info: (message: string, context?: Record<string, unknown>) => log('INFO', message, context),
  warn: (message: string, context?: Record<string, unknown>) => log('WARN', message, context),
  error: (message: string, context?: Record<string, unknown>) => log('ERROR', message, context),
};
