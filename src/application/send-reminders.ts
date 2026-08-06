import type { EggRepository } from '../domain/egg-repository';
import type { IPushClient } from '../adapters/line/push-client';
import type { NotificationKey } from '../domain/egg';
import { calcNotificationDates } from '../domain/egg';
import { todayJst } from '../shared/date-utils';
import { NOTIFICATION_SCHEDULE } from '../shared/constants';
import { logger } from '../shared/logger';

export type SendRemindersResult = {
  /** 処理した卵レコード数 */
  totalProcessed: number;
  /** 通知を送ったユーザー数 */
  notifiedCount: number;
  /** スキップしたユーザー数（通知済み or 条件未達） */
  skippedCount: number;
};

/**
 * 定期通知ユースケース
 *
 * 全ユーザーの卵データを走査し、通知条件を満たす場合に LINE Push を送信する。
 *
 * 通知条件（AND）:
 * - today >= purchaseDate + N日
 * - notifiedAt.weekN が未設定（まだ通知していない）
 *
 * @param repository 卵データリポジトリ
 * @param pushClient LINE Push クライアント
 * @param today 今日の日付（YYYY-MM-DD）。省略時は JST の今日
 */
export async function sendReminders(
  repository: EggRepository,
  pushClient: IPushClient,
  today: string = todayJst(),
): Promise<SendRemindersResult> {
  logger.info('sendReminders started', { today });

  const eggs = await repository.findAll();
  logger.info('Fetched all egg records', { count: eggs.length });

  let notifiedCount = 0;
  let skippedCount = 0;

  for (const egg of eggs) {
    const notificationDates = calcNotificationDates(egg.purchaseDate);

    for (const schedule of NOTIFICATION_SCHEDULE) {
      const { key, label } = schedule;
      const notificationDate = notificationDates[key];

      // 条件1: 今日が通知予定日以降か
      if (today < notificationDate) {
        logger.info('Notification not yet due, skipping', {
          userId: egg.userId.slice(0, 4) + '***',
          key,
          notificationDate,
          today,
        });
        skippedCount++;
        continue;
      }

      // 条件2: まだ通知していないか
      if (egg.notifiedAt[key]) {
        logger.info('Already notified, skipping', {
          userId: egg.userId.slice(0, 4) + '***',
          key,
          notifiedAt: egg.notifiedAt[key],
        });
        skippedCount++;
        continue;
      }

      // Push 送信
      const message = buildNotificationMessage(label, egg.expirationDate, today);
      try {
        await pushClient.pushMessage(egg.userId, [{ type: 'text', text: message }]);
        await repository.markNotified(egg.userId, key as NotificationKey, new Date().toISOString());
        notifiedCount++;
        logger.info('Notification sent', {
          userId: egg.userId.slice(0, 4) + '***',
          key,
        });
      } catch (error) {
        // 1ユーザーの失敗で全体を止めない。ログに残して次のユーザーへ
        logger.error('Failed to send notification', {
          userId: egg.userId.slice(0, 4) + '***',
          key,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  const result: SendRemindersResult = {
    totalProcessed: eggs.length,
    notifiedCount,
    skippedCount,
  };

  logger.info('sendReminders completed', result);
  return result;
}

/**
 * 通知メッセージ本文を生成する
 */
function buildNotificationMessage(
  label: string,
  expirationDate: string,
  today: string,
): string {
  const [year, month, day] = expirationDate.split('-').map(Number);
  const formattedExpiration = `${year}年${month}月${day}日`;

  // 賞味期限まで何日か計算
  const todayMs = new Date(`${today}T12:00:00Z`).getTime();
  const expMs = new Date(`${expirationDate}T12:00:00Z`).getTime();
  const remainingDays = Math.round((expMs - todayMs) / (1000 * 60 * 60 * 24));

  const remainingText =
    remainingDays > 0
      ? `残り${remainingDays}日`
      : remainingDays === 0
        ? '今日が期限です'
        : `${Math.abs(remainingDays)}日前に期限切れ`;

  return [
    `🥚 卵を購入してから${label}が経ちました。`,
    '',
    `⏰ 賞味期限: ${formattedExpiration}（${remainingText}）`,
    '',
    '早めに使い切りましょう！',
  ].join('\n');
}
