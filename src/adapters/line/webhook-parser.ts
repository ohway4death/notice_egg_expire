import * as crypto from 'crypto';
import type { WebhookEvent, MessageEvent, TextEventMessage } from '@line/bot-sdk';

export type ParsedWebhook = {
  destination: string;
  events: WebhookEvent[];
};

/**
 * LINE Webhook の署名を検証する
 * 不正なリクエストを拒否するために必須の処理
 *
 * @see https://developers.line.biz/ja/docs/messaging-api/receiving-messages/#verify-signature
 */
export function validateSignature(
  rawBody: string,
  channelSecret: string,
  signature: string,
): boolean {
  const hmac = crypto.createHmac('sha256', channelSecret);
  hmac.update(rawBody);
  const expectedSignature = hmac.digest('base64');
  return expectedSignature === signature;
}

/**
 * Webhook リクエストボディを ParsedWebhook にパースする
 */
export function parseWebhookBody(rawBody: string): ParsedWebhook {
  const parsed = JSON.parse(rawBody) as ParsedWebhook;
  return parsed;
}

/**
 * WebhookEvent がテキストメッセージイベントかどうかを判定する
 */
export function isTextMessageEvent(
  event: WebhookEvent,
): event is MessageEvent & { message: TextEventMessage } {
  return event.type === 'message' && event.message.type === 'text';
}
