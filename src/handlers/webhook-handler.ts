import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getConfig } from '../config';
import { validateSignature, parseWebhookBody, isTextMessageEvent } from '../adapters/line/webhook-parser';
import { LineReplyClient } from '../adapters/line/reply-client';
import {
  buildDateSelectMessage,
  buildRegistrationCompleteMessage,
  buildInvalidDateMessage,
  buildHelpMessage,
} from '../adapters/line/message-builder';
import { registerEgg } from '../application/register-egg';
import { DynamoDbEggRepository } from '../infrastructure/dynamodb-egg-repository';
import { parseDateInput } from '../shared/date-utils';
import { logger } from '../shared/logger';

// コールドスタート時に一度だけ初期化する
const repository = new DynamoDbEggRepository();

/**
 * LINE Webhook を受信する Lambda ハンドラー
 *
 * 対応するメッセージパターン:
 * - 「卵登録」 → 購入日選択のクイックリプライを返す
 * - 「今日」「昨日」「YYYY-MM-DD」「MM/DD」 → 卵を登録して完了メッセージを返す
 * - その他 → ヘルプメッセージを返す
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const requestId = event.requestContext.requestId;
  logger.info('Webhook received', { requestId });

  const rawBody = event.body ?? '';
  if (!rawBody) {
    logger.warn('Empty request body', { requestId });
    return { statusCode: 400, body: 'Bad Request' };
  }

  const config = await getConfig();

  // 署名検証
  const signature = event.headers['x-line-signature'] ?? '';
  if (!validateSignature(rawBody, config.lineChannelSecret, signature)) {
    logger.warn('Invalid signature', { requestId });
    return { statusCode: 403, body: 'Forbidden' };
  }

  const { events } = parseWebhookBody(rawBody);
  logger.info('Parsed webhook events', { requestId, eventCount: events.length });

  const replyClient = new LineReplyClient(config.lineChannelAccessToken);

  for (const lineEvent of events) {
    if (!isTextMessageEvent(lineEvent)) {
      logger.info('Skipping non-text event', { requestId, eventType: lineEvent.type });
      continue;
    }

    const text = lineEvent.message.text.trim();
    const userId = lineEvent.source.userId ?? '';
    const replyToken = lineEvent.replyToken;

    logger.info('Processing text message', {
      requestId,
      userId: userId.slice(0, 4) + '***',
    });

    // 「卵登録」 → 日付選択クイックリプライを返す
    if (text === '卵登録') {
      await replyClient.replyMessage(replyToken, [buildDateSelectMessage()]);
      continue;
    }

    // 日付入力パターンか判定（「今日」「昨日」「YYYY-MM-DD」「MM/DD」）
    // ただし「日付を入力（例: ...）」というクイックリプライのラベル文字列は除外
    const isDateInput =
      text === '今日' ||
      text === '昨日' ||
      /^\d{4}-\d{2}-\d{2}$/.test(text) ||
      /^\d{1,2}\/\d{1,2}$/.test(text);

    if (isDateInput) {
      const result = await registerEgg(
        { userId, rawDateInput: text },
        repository,
      );

      if (result.success) {
        await replyClient.replyMessage(replyToken, [buildRegistrationCompleteMessage(result)]);
      } else {
        await replyClient.replyMessage(replyToken, [buildInvalidDateMessage()]);
      }
      continue;
    }

    // 未知のメッセージ → ヘルプを返す
    await replyClient.replyMessage(replyToken, [buildHelpMessage()]);
  }

  // LINE Platform には常に 200 を返す
  return { statusCode: 200, body: 'OK' };
}
