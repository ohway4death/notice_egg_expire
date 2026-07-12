import { messagingApi } from '@line/bot-sdk';
import { logger } from '../../shared/logger';

/**
 * LINE Reply API クライアント
 * テキストメッセージによる返信を担当する
 */
export class LineReplyClient {
  private client: messagingApi.MessagingApiClient;

  constructor(channelAccessToken: string) {
    this.client = new messagingApi.MessagingApiClient({ channelAccessToken });
  }

  /**
   * テキストメッセージで返信する
   */
  async replyText(replyToken: string, text: string): Promise<void> {
    await this.client.replyMessage({
      replyToken,
      messages: [
        {
          type: 'text',
          text,
        },
      ],
    });
    logger.info('Reply sent', { replyToken: replyToken.slice(0, 8) + '***' });
  }
}
