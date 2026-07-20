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
 * 購入日から賞味期限を計算する（購入日 + 30日）
 */
export function calcExpirationDate(purchaseDate: string): string {
  const date = new Date(`${purchaseDate}T00:00:00+09:00`);
  date.setDate(date.getDate() + 30);
  // YYYY-MM-DD 形式で返す
  return date.toISOString().slice(0, 10);
}

/**
 * 購入日から各通知予定日を計算する
 * - week1: 購入から7日後
 * - week2: 購入から14日後
 * - week3: 購入から21日後
 */
export function calcNotificationDates(purchaseDate: string): Record<NotificationKey, string> {
  const base = new Date(`${purchaseDate}T00:00:00+09:00`);

  const addDays = (d: Date, days: number): string => {
    const result = new Date(d);
    result.setDate(result.getDate() + days);
    return result.toISOString().slice(0, 10);
  };

  return {
    week1: addDays(base, 7),
    week2: addDays(base, 14),
    week3: addDays(base, 21),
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
