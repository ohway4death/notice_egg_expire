import { messagingApi } from '@line/bot-sdk';
import type { Message } from '@line/bot-sdk';
import { logger } from '../../shared/logger';

/**
 * LINE Push API クライアントのインターフェース
 * テスト時のモック差し替えに使う
 */
export interface IPushClient {
  pushMessage(userId: string, messages: Message[]): Promise<void>;
  pushText(userId: string, text: string): Promise<void>;
}

/**
 * LINE Push API クライアント
 * 定期通知ジョブからユーザーへの Push メッセージ送信を担当する
 */
export class LinePushClient implements IPushClient {
  private client: messagingApi.MessagingApiClient;

  constructor(channelAccessToken: string) {
    this.client = new messagingApi.MessagingApiClient({ channelAccessToken });
  }

  /**
   * 指定ユーザーに Push メッセージを送信する
   */
  async pushMessage(userId: string, messages: Message[]): Promise<void> {
    await this.client.pushMessage({
      to: userId,
      messages,
    });
    logger.info('Push sent', {
      userId: userId.slice(0, 4) + '***',
      messageCount: messages.length,
    });
  }

  /**
   * テキストメッセージを Push する（後方互換用）
   */
  async pushText(userId: string, text: string): Promise<void> {
    await this.pushMessage(userId, [{ type: 'text', text }]);
  }
}
