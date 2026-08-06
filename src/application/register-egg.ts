import type { EggRepository } from '../domain/egg-repository';
import { createEggRecord, calcNotificationDates } from '../domain/egg';
import { parseDateInput } from '../shared/date-utils';
import { logger } from '../shared/logger';

export type RegisterEggInput = {
  userId: string;
  /** ユーザーが送信したテキスト（「今日」「昨日」「2026-07-20」「7/20」など） */
  rawDateInput: string;
};

export type RegisterEggResult =
  | {
      success: true;
      purchaseDate: string;
      expirationDate: string;
      notificationDates: { week1: string; week2: string; week3: string };
    }
  | {
      success: false;
      reason: 'invalid_date';
    };

/**
 * 卵登録ユースケース
 *
 * - 入力テキストを日付にパース
 * - EggRecord を生成して DynamoDB に保存（上書き）
 * - 登録結果（購入日・通知予定日）を返す
 */
export async function registerEgg(
  input: RegisterEggInput,
  repository: EggRepository,
  now: Date = new Date(),
): Promise<RegisterEggResult> {
  const purchaseDate = parseDateInput(input.rawDateInput, now);

  if (!purchaseDate) {
    logger.info('Invalid date input', {
      userId: input.userId.slice(0, 4) + '***',
      rawInput: input.rawDateInput,
    });
    return { success: false, reason: 'invalid_date' };
  }

  const egg = createEggRecord({ userId: input.userId, purchaseDate }, now);
  await repository.save(egg);

  const notificationDates = calcNotificationDates(purchaseDate);

  logger.info('Egg registered', {
    userId: input.userId.slice(0, 4) + '***',
    purchaseDate,
  });

  return {
    success: true,
    purchaseDate,
    expirationDate: egg.expirationDate,
    notificationDates,
  };
}
