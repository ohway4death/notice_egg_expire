/**
 * 卵データのドメインモデル
 *
 * ユーザーごとに最新1件の卵データを管理する。
 * 購入日・賞味期限・通知済み状態を保持する。
 */

/** 通知タイミングの種別 */
export type NotificationKey = 'week1' | 'week2' | 'week3';

/** 通知済み状態。送信済みの場合は送信日時（ISO8601）を保持する */
export type NotifiedAt = {
  week1?: string; // 購入から7日後通知の送信日時
  week2?: string; // 購入から14日後通知の送信日時
  week3?: string; // 購入から21日後通知の送信日時
};

/**
 * 卵レコード
 * DynamoDB に永続化する卵データの構造
 */
export type EggRecord = {
  /** パーティションキー（LINE の userId） */
  userId: string;
  /** 購入日（YYYY-MM-DD 形式） */
  purchaseDate: string;
  /** 賞味期限（purchaseDate + 30日、YYYY-MM-DD 形式） */
  expirationDate: string;
  /** 通知済み状態 */
  notifiedAt: NotifiedAt;
  /** 登録日時（ISO8601） */
  registeredAt: string;
  /** 更新日時（ISO8601） */
  updatedAt: string;
};

/**
 * 卵の新規登録に必要な入力データ
 */
export type CreateEggInput = {
  userId: string;
  purchaseDate: string;
};

/**
 * YYYY-MM-DD の日付文字列に指定日数を加算して YYYY-MM-DD を返す
 * UTC のオフセットに依存しないよう、文字列を直接操作する
 */
function addDaysToDateStr(dateStr: string, days: number): string {
  // UTC 正午を基準にすることでサマータイム・タイムゾーンの影響を受けない
  const date = new Date(`${dateStr}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * 購入日から賞味期限を計算する（購入日 + 30日）
 */
export function calcExpirationDate(purchaseDate: string): string {
  return addDaysToDateStr(purchaseDate, 30);
}

/**
 * 購入日から各通知予定日を計算する
 * - week1: 購入から7日後
 * - week2: 購入から14日後
 * - week3: 購入から21日後
 */
export function calcNotificationDates(purchaseDate: string): Record<NotificationKey, string> {
  return {
    week1: addDaysToDateStr(purchaseDate, 7),
    week2: addDaysToDateStr(purchaseDate, 14),
    week3: addDaysToDateStr(purchaseDate, 21),
  };
}

/**
 * CreateEggInput から EggRecord を生成する
 */
export function createEggRecord(input: CreateEggInput, now: Date): EggRecord {
  const nowIso = now.toISOString();
  return {
    userId: input.userId,
    purchaseDate: input.purchaseDate,
    expirationDate: calcExpirationDate(input.purchaseDate),
    notifiedAt: {},
    registeredAt: nowIso,
    updatedAt: nowIso,
  };
}
