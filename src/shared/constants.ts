/**
 * アプリケーション全体で使う定数
 *
 * 通知タイミングなどのルールはここに集約し、コードへの直書きを避ける。
 */

/** 卵の賞味期限（購入日からの日数） */
export const EGG_EXPIRATION_DAYS = 30;

/**
 * 通知タイミングの定義
 * key: NotificationKey, days: 購入日からの経過日数
 */
export const NOTIFICATION_SCHEDULE = [
  { key: 'week1' as const, days: 7,  label: '1週間' },
  { key: 'week2' as const, days: 14, label: '2週間' },
  { key: 'week3' as const, days: 21, label: '3週間' },
] as const;
