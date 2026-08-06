import type { EggRepository } from '../domain/egg-repository';
import { calcNotificationDates } from '../domain/egg';
import { todayJst } from '../shared/date-utils';
import { logger } from '../shared/logger';

export type EggStatusResult =
  | {
      found: true;
      purchaseDate: string;
      expirationDate: string;
      remainingDays: number; // 負数 = 期限切れ、0 = 当日、正数 = 残り日数
      notificationDates: { week1: string; week2: string; week3: string };
    }
  | {
      found: false;
    };

/**
 * 卵の状態取得ユースケース
 *
 * - DynamoDB から卵データを取得
 * - 今日の JST 日付から賞味期限までの残り日数を計算
 * - 結果を返す
 */
export async function getEggStatus(
  userId: string,
  repository: EggRepository,
  today: string = todayJst(),
): Promise<EggStatusResult> {
  const egg = await repository.findByUserId(userId);

  if (!egg) {
    logger.info('No egg found for user', { userId: userId.slice(0, 4) + '***' });
    return { found: false };
  }

  const remainingDays = calcRemainingDays(today, egg.expirationDate);
  const notificationDates = calcNotificationDates(egg.purchaseDate);

  logger.info('Egg status retrieved', {
    userId: userId.slice(0, 4) + '***',
    remainingDays,
  });

  return {
    found: true,
    purchaseDate: egg.purchaseDate,
    expirationDate: egg.expirationDate,
    remainingDays,
    notificationDates,
  };
}

/**
 * 今日から賞味期限日までの残り日数を計算する
 * - 正数: 残り日数
 * - 0: 今日が期限
 * - 負数: 期限切れ（何日前に切れたか）
 */
export function calcRemainingDays(today: string, expirationDate: string): number {
  // UTC 正午基準で比較することでタイムゾーンの影響を排除
  const todayMs = new Date(`${today}T12:00:00Z`).getTime();
  const expirationMs = new Date(`${expirationDate}T12:00:00Z`).getTime();
  const diffMs = expirationMs - todayMs;
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}
