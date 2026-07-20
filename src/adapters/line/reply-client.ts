import { messagingApi } from '@line/bot-sdk';
import type { Message } from '@line/bot-sdk';
import { logger } from '../../shared/logger';

/**
 * LINE Reply API クライアント
 * テキストメッセージ・リッチメッセージによる返信を担当する
 */
export class LineReplyClient {
  private client: messagingApi.MessagingApiClient;

  constructor(channelAccessToken: string) {
    this.client = new messagingApi.MessagingApiClient({ channelAccessToken });
  }

  /**
   * 1件以上のメッセージで返信する
   */
  async replyMessage(replyToken: string, messages: Message[]): Promise<void> {
    await this.client.replyMessage({
      replyToken,
      messages,
    });
    logger.info('Reply sent', { replyToken: replyToken.slice(0, 8) + '***', messageCount: messages.length });
  }

  /**
   * テキストメッセージで返信する（後方互換用）
   */
  async replyText(replyToken: string, text: string): Promise<void> {
    await this.replyMessage(replyToken, [{ type: 'text', text }]);
  }
}
