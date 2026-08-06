/**
 * JST（Asia/Tokyo）日付操作ユーティリティ
 *
 * タイムゾーン処理を一箇所に集約し、日付計算のミスを防ぐ。
 * 外部ライブラリに依存せず、標準の Date を使って実装する。
 */

const JST_OFFSET_MS = 9 * 60 * 60 * 1000; // UTC+9

/**
 * 指定した Date の JST での日付文字列を返す（YYYY-MM-DD 形式）
 */
export function toJstDateString(date: Date): string {
  const jstDate = new Date(date.getTime() + JST_OFFSET_MS);
  return jstDate.toISOString().slice(0, 10);
}

/**
 * 現在の JST 日付文字列を返す（YYYY-MM-DD 形式）
 */
export function todayJst(): string {
  return toJstDateString(new Date());
}

/**
 * 昨日の JST 日付文字列を返す（YYYY-MM-DD 形式）
 */
export function yesterdayJst(): string {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return toJstDateString(yesterday);
}

/**
 * テキスト入力から YYYY-MM-DD 形式の日付文字列にパースする
 *
 * 対応フォーマット:
 * - "今日" → 今日の JST 日付
 * - "昨日" → 昨日の JST 日付
 * - "YYYY-MM-DD" → そのまま
 * - "MM/DD" → 現在の年を補完
 *
 * パースできない場合は null を返す
 *
 * @param input パース対象の文字列
 * @param now 現在時刻（省略時は実際の現在時刻。テストでは固定値を渡す）
 */
export function parseDateInput(input: string, now: Date = new Date()): string | null {
  const trimmed = input.trim();

  // キーワード
  if (trimmed === '今日') return toJstDateString(now);
  if (trimmed === '昨日') {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    return toJstDateString(yesterday);
  }

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    if (isValidDate(trimmed)) return trimmed;
    return null;
  }

  // MM/DD（現在の JST 年を補完）
  const mmddMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (mmddMatch) {
    const currentYear = new Date(now.getTime() + JST_OFFSET_MS).getUTCFullYear();
    const month = mmddMatch[1].padStart(2, '0');
    const day = mmddMatch[2].padStart(2, '0');
    const candidate = `${currentYear}-${month}-${day}`;
    if (isValidDate(candidate)) return candidate;
    return null;
  }

  return null;
}

/**
 * YYYY-MM-DD 形式の文字列が有効な日付かどうかを検証する
 */
export function isValidDate(dateStr: string): boolean {
  const date = new Date(`${dateStr}T00:00:00+09:00`);
  if (isNaN(date.getTime())) return false;
  // 月・日が範囲外のときに Date が自動補正されるケースを検出
  return date.toISOString().slice(0, 10) === dateStr ||
    toJstDateString(date) === dateStr;
}
