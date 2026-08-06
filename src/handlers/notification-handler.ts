import { getConfig } from '../config';
import { DynamoDbEggRepository } from '../infrastructure/dynamodb-egg-repository';
import { LinePushClient } from '../adapters/line/push-client';
import { sendReminders } from '../application/send-reminders';
import { logger } from '../shared/logger';

// コールドスタート時に一度だけ初期化する
const repository = new DynamoDbEggRepository();

/**
 * 定期通知 Lambda ハンドラー
 *
 * EventBridge Scheduler から毎朝 JST 9:00 に呼び出される。
 * 全ユーザーの卵データを走査し、通知条件を満たすユーザーに LINE Push を送る。
 */
export async function handler(): Promise<void> {
  logger.info('Notification handler started');

  const config = await getConfig();
  const pushClient = new LinePushClient(config.lineChannelAccessToken);

  const result = await sendReminders(repository, pushClient);

  logger.info('Notification handler completed', {
    totalProcessed: result.totalProcessed,
    notifiedCount: result.notifiedCount,
    skippedCount: result.skippedCount,
  });
}
