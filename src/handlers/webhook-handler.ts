import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getConfig } from '../config';
import { validateSignature, parseWebhookBody, isTextMessageEvent } from '../adapters/line/webhook-parser';
import { LineReplyClient } from '../adapters/line/reply-client';
import { logger } from '../shared/logger';

/**
 * LINE Webhook を受信する Lambda ハンドラー
 *
 * 処理フロー:
 * 1. 署名検証（不正リクエストを 403 で拒否）
 * 2. Webhook イベントをパース
 * 3. テキストメッセージイベントをおうむ返し
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const requestId = event.requestContext.requestId;
  logger.info('Webhook received', { requestId });

  // リクエストボディの取得
  const rawBody = event.body ?? '';
  if (!rawBody) {
    logger.warn('Empty request body', { requestId });
    return { statusCode: 400, body: 'Bad Request' };
  }

  // 設定値を SSM から取得
  const config = await getConfig();

  // 署名検証
  const signature = event.headers['x-line-signature'] ?? '';
  if (!validateSignature(rawBody, config.lineChannelSecret, signature)) {
    logger.warn('Invalid signature', { requestId });
    return { statusCode: 403, body: 'Forbidden' };
  }

  // Webhook イベントのパース
  const { events } = parseWebhookBody(rawBody);
  logger.info('Parsed webhook events', { requestId, eventCount: events.length });

  const replyClient = new LineReplyClient(config.lineChannelAccessToken);

  // 各イベントを処理（LINE の仕様上、複数イベントが同時に届く場合がある）
  for (const lineEvent of events) {
    if (!isTextMessageEvent(lineEvent)) {
      // テキスト以外のイベント（スタンプ、画像など）は現時点では無視
      logger.info('Skipping non-text event', { requestId, eventType: lineEvent.type });
      continue;
    }

    const receivedText = lineEvent.message.text;
    const replyToken = lineEvent.replyToken;

    logger.info('Processing text message', {
      requestId,
      messageLength: receivedText.length,
    });

    // おうむ返し
    await replyClient.replyText(replyToken, receivedText);
  }

  // LINE Platform には常に 200 を返す（エラーでも 200）
  return { statusCode: 200, body: 'OK' };
}
