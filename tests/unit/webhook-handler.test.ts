// eslint-disable-next-line @typescript-eslint/no-explicit-any
type APIGatewayProxyEventV2 = any;

// --- モック定義（import より前に hoisting が必要なため jest.mock を先に書く）---

jest.mock('../../src/config', () => ({
  getConfig: jest.fn(),
}));

jest.mock('../../src/adapters/line/webhook-parser', () => ({
  validateSignature: jest.fn().mockReturnValue(true),
  parseWebhookBody: jest.fn(),
  isTextMessageEvent: jest.fn().mockReturnValue(true),
}));

jest.mock('../../src/adapters/line/reply-client', () => ({
  LineReplyClient: jest.fn().mockImplementation(() => ({
    replyMessage: jest.fn().mockResolvedValue(undefined),
  })),
}));

jest.mock('../../src/adapters/line/message-builder', () => ({
  buildDateSelectMessage: jest.fn().mockReturnValue({ type: 'text', text: 'date-select' }),
  buildRegistrationCompleteMessage: jest.fn().mockReturnValue({ type: 'text', text: 'complete' }),
  buildInvalidDateMessage: jest.fn().mockReturnValue({ type: 'text', text: 'invalid-date' }),
  buildHelpMessage: jest.fn().mockReturnValue({ type: 'text', text: 'help' }),
  buildEggStatusMessage: jest.fn().mockReturnValue({ type: 'text', text: 'status' }),
  buildNoEggMessage: jest.fn().mockReturnValue({ type: 'text', text: 'no-egg' }),
  buildUnauthorizedMessage: jest.fn().mockReturnValue({ type: 'text', text: 'unauthorized' }),
}));

jest.mock('../../src/application/register-egg', () => ({
  registerEgg: jest.fn().mockResolvedValue({ success: true, purchaseDate: '2026-08-01', expirationDate: '2026-08-31', notificationDates: {} }),
}));

jest.mock('../../src/application/get-egg-status', () => ({
  getEggStatus: jest.fn().mockResolvedValue({ found: false }),
}));

jest.mock('../../src/infrastructure/dynamodb-egg-repository', () => ({
  DynamoDbEggRepository: jest.fn().mockImplementation(() => ({})),
}));

// --- テスト本体 ---

import { handler } from '../../src/handlers/webhook-handler';
import { getConfig } from '../../src/config';
import { parseWebhookBody, isTextMessageEvent } from '../../src/adapters/line/webhook-parser';
import { LineReplyClient } from '../../src/adapters/line/reply-client';

const mockGetConfig = getConfig as jest.Mock;
const mockParseWebhookBody = parseWebhookBody as jest.Mock;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockIsTextMessageEvent = isTextMessageEvent as unknown as jest.Mock<any, any>;

/** テスト用の最小限の APIGatewayProxyEventV2 を生成する */
function createEvent(overrides: Partial<APIGatewayProxyEventV2> = {}): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: 'POST /webhook',
    rawPath: '/webhook',
    rawQueryString: '',
    headers: { 'x-line-signature': 'dummy-signature' },
    requestContext: {
      accountId: '123456789012',
      apiId: 'test-api',
      domainName: 'test.execute-api.ap-northeast-1.amazonaws.com',
      domainPrefix: 'test',
      http: { method: 'POST', path: '/webhook', protocol: 'HTTP/1.1', sourceIp: '1.2.3.4', userAgent: 'test' },
      requestId: 'test-request-id',
      routeKey: 'POST /webhook',
      stage: '$default',
      time: '01/Jan/2026:00:00:00 +0000',
      timeEpoch: 1735689600000,
    },
    body: '{"destination":"U000","events":[]}',
    isBase64Encoded: false,
    ...overrides,
  };
}

/** テスト用の LINE テキストメッセージイベントを生成する */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function createLineTextEvent(userId: string, text: string = '確認') {
  return {
    type: 'message',
    replyToken: 'dummy-reply-token',
    source: { type: 'user', userId },
    message: { type: 'text', id: 'msg-001', text },
  };
}

const ALLOWED_USER_ID = 'UallowedUser1234567890';
const BLOCKED_USER_ID = 'UblockedUser0987654321';

describe('webhook-handler ホワイトリストチェック', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // デフォルト: ALLOWED_USER_ID のみ許可
    mockGetConfig.mockResolvedValue({
      lineChannelSecret: 'test-secret',
      lineChannelAccessToken: 'test-token',
      allowedUserIds: [ALLOWED_USER_ID],
    });
  });

  describe('許可ユーザーのメッセージ', () => {
    it('ホワイトリストに含まれる userId のメッセージは処理され replyMessage が呼ばれる', async () => {
      const lineEvent = createLineTextEvent(ALLOWED_USER_ID, '確認');
      mockParseWebhookBody.mockReturnValue({ events: [lineEvent] });
      mockIsTextMessageEvent.mockReturnValue(true);

      const result = await handler(createEvent({ body: '{}' }));

      expect(result).toMatchObject({ statusCode: 200 });

      // replyMessage が呼ばれている（メッセージ処理が実行された）
      const mockReplyInstance = (LineReplyClient as jest.Mock).mock.results[0].value;
      expect(mockReplyInstance.replyMessage).toHaveBeenCalledTimes(1);
    });
  });

  describe('未許可ユーザーのメッセージ', () => {
    it('ホワイトリストに含まれない userId のメッセージには案内メッセージが返信される', async () => {
      const lineEvent = createLineTextEvent(BLOCKED_USER_ID, '確認');
      mockParseWebhookBody.mockReturnValue({ events: [lineEvent] });
      mockIsTextMessageEvent.mockReturnValue(true);

      const result = await handler(createEvent({ body: '{}' }));

      // LINE Platform には 200 を返す
      expect(result).toMatchObject({ statusCode: 200 });

      // replyMessage が呼ばれている（エラーメッセージを返信）
      const mockReplyInstance = (LineReplyClient as jest.Mock).mock.results[0].value;
      expect(mockReplyInstance.replyMessage).toHaveBeenCalledTimes(1);
    });

    it('userId が空文字のイベントには案内メッセージが返信される', async () => {
      const lineEvent = createLineTextEvent('', '確認');
      mockParseWebhookBody.mockReturnValue({ events: [lineEvent] });
      mockIsTextMessageEvent.mockReturnValue(true);

      const result = await handler(createEvent({ body: '{}' }));

      expect(result).toMatchObject({ statusCode: 200 });

      const mockReplyInstance = (LineReplyClient as jest.Mock).mock.results[0].value;
      expect(mockReplyInstance.replyMessage).toHaveBeenCalledTimes(1);
    });

    it('allowedUserIds が空配列の場合は全ユーザーに案内メッセージが返信される', async () => {
      mockGetConfig.mockResolvedValue({
        lineChannelSecret: 'test-secret',
        lineChannelAccessToken: 'test-token',
        allowedUserIds: [],
      });

      const lineEvent = createLineTextEvent(ALLOWED_USER_ID, '確認');
      mockParseWebhookBody.mockReturnValue({ events: [lineEvent] });
      mockIsTextMessageEvent.mockReturnValue(true);

      const result = await handler(createEvent({ body: '{}' }));

      expect(result).toMatchObject({ statusCode: 200 });

      const mockReplyInstance = (LineReplyClient as jest.Mock).mock.results[0].value;
      expect(mockReplyInstance.replyMessage).toHaveBeenCalledTimes(1);
    });
  });

  describe('複数イベントの混在', () => {
    it('許可ユーザーと未許可ユーザーが混在する場合、両方に返信が返る', async () => {
      const allowedEvent = createLineTextEvent(ALLOWED_USER_ID, '確認');
      const blockedEvent = createLineTextEvent(BLOCKED_USER_ID, '確認');
      mockParseWebhookBody.mockReturnValue({ events: [allowedEvent, blockedEvent] });
      mockIsTextMessageEvent.mockReturnValue(true);

      const result = await handler(createEvent({ body: '{}' }));

      expect(result).toMatchObject({ statusCode: 200 });

      // 許可ユーザー + 未許可ユーザーの2件 replyMessage が呼ばれる
      const mockReplyInstance = (LineReplyClient as jest.Mock).mock.results[0].value;
      expect(mockReplyInstance.replyMessage).toHaveBeenCalledTimes(2);
    });
  });
});
