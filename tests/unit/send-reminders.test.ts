import { sendReminders } from '../../src/application/send-reminders';
import type { EggRepository } from '../../src/domain/egg-repository';
import type { EggRecord } from '../../src/domain/egg';
import type { IPushClient } from '../../src/adapters/line/push-client';

/** EggRepository のモック実装 */
function createMockRepository(eggs: EggRecord[] = []): jest.Mocked<EggRepository> {
  return {
    findByUserId: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    markNotified: jest.fn().mockResolvedValue(undefined),
    findAll: jest.fn().mockResolvedValue(eggs),
  };
}

/** IPushClient のモック実装 */
function createMockPushClient(): jest.Mocked<IPushClient> {
  return {
    pushMessage: jest.fn().mockResolvedValue(undefined),
    pushText: jest.fn().mockResolvedValue(undefined),
  };
}

const TEST_USER_ID = 'U1234567890abcdef';

/** 購入日から n 日後の YYYY-MM-DD を返すヘルパー */
function addDays(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 基準購入日 */
const PURCHASE_DATE = '2026-07-01';

/** 通知条件を満たす卵レコードを生成する（通知未送信） */
function createEggRecord(overrides: Partial<EggRecord> = {}): EggRecord {
  return {
    userId: TEST_USER_ID,
    purchaseDate: PURCHASE_DATE,
    expirationDate: addDays(PURCHASE_DATE, 30),
    notifiedAt: {},
    registeredAt: `${PURCHASE_DATE}T10:00:00.000Z`,
    updatedAt: `${PURCHASE_DATE}T10:00:00.000Z`,
    ...overrides,
  };
}

describe('sendReminders', () => {
  describe('通知対象ユーザーがいない場合', () => {
    it('卵データが0件のとき push は送られない', async () => {
      const repo = createMockRepository([]);
      const push = createMockPushClient();

      const result = await sendReminders(repo, push, '2026-07-08');

      expect(push.pushMessage).not.toHaveBeenCalled();
      expect(result.totalProcessed).toBe(0);
      expect(result.notifiedCount).toBe(0);
    });
  });

  describe('1週間後（week1）の通知', () => {
    it('購入から7日後の今日、week1 未通知なら push が送られる', async () => {
      const egg = createEggRecord();
      const repo = createMockRepository([egg]);
      const push = createMockPushClient();
      const today = addDays(PURCHASE_DATE, 7); // 2026-07-08

      const result = await sendReminders(repo, push, today);

      expect(push.pushMessage).toHaveBeenCalledTimes(1);
      expect(push.pushMessage).toHaveBeenCalledWith(
        TEST_USER_ID,
        expect.arrayContaining([
          expect.objectContaining({ type: 'text', text: expect.stringContaining('1週間') }),
        ]),
      );
      expect(repo.markNotified).toHaveBeenCalledWith(TEST_USER_ID, 'week1', expect.any(String));
      expect(result.notifiedCount).toBe(1);
    });

    it('購入から6日後はまだ week1 通知を送らない', async () => {
      const egg = createEggRecord();
      const repo = createMockRepository([egg]);
      const push = createMockPushClient();
      const today = addDays(PURCHASE_DATE, 6); // 2026-07-07

      const result = await sendReminders(repo, push, today);

      expect(push.pushMessage).not.toHaveBeenCalled();
      expect(result.notifiedCount).toBe(0);
      expect(result.skippedCount).toBe(3); // week1, week2, week3 すべてスキップ
    });

    it('week1 が通知済みなら再送しない', async () => {
      const egg = createEggRecord({
        notifiedAt: { week1: '2026-07-08T00:00:00.000Z' },
      });
      const repo = createMockRepository([egg]);
      const push = createMockPushClient();
      const today = addDays(PURCHASE_DATE, 8); // 2026-07-09

      const result = await sendReminders(repo, push, today);

      // week1 はスキップ、week2・week3 は未到達
      expect(push.pushMessage).not.toHaveBeenCalled();
      expect(result.skippedCount).toBe(3);
    });
  });

  describe('2週間後（week2）の通知', () => {
    it('購入から14日後の今日、week2 未通知なら push が送られる', async () => {
      const egg = createEggRecord({
        notifiedAt: { week1: '2026-07-08T00:00:00.000Z' }, // week1 は送信済み
      });
      const repo = createMockRepository([egg]);
      const push = createMockPushClient();
      const today = addDays(PURCHASE_DATE, 14); // 2026-07-15

      const result = await sendReminders(repo, push, today);

      expect(push.pushMessage).toHaveBeenCalledTimes(1);
      expect(push.pushMessage).toHaveBeenCalledWith(
        TEST_USER_ID,
        expect.arrayContaining([
          expect.objectContaining({ text: expect.stringContaining('2週間') }),
        ]),
      );
      expect(repo.markNotified).toHaveBeenCalledWith(TEST_USER_ID, 'week2', expect.any(String));
      expect(result.notifiedCount).toBe(1);
    });
  });

  describe('3週間後（week3）の通知', () => {
    it('購入から21日後の今日、week3 未通知なら push が送られる', async () => {
      const egg = createEggRecord({
        notifiedAt: {
          week1: '2026-07-08T00:00:00.000Z',
          week2: '2026-07-15T00:00:00.000Z',
        },
      });
      const repo = createMockRepository([egg]);
      const push = createMockPushClient();
      const today = addDays(PURCHASE_DATE, 21); // 2026-07-22

      const result = await sendReminders(repo, push, today);

      expect(push.pushMessage).toHaveBeenCalledTimes(1);
      expect(push.pushMessage).toHaveBeenCalledWith(
        TEST_USER_ID,
        expect.arrayContaining([
          expect.objectContaining({ text: expect.stringContaining('3週間') }),
        ]),
      );
      expect(repo.markNotified).toHaveBeenCalledWith(TEST_USER_ID, 'week3', expect.any(String));
      expect(result.notifiedCount).toBe(1);
    });
  });

  describe('複数通知が同日に該当する場合', () => {
    it('week1・week2・week3 がすべて未通知のまま21日後になった場合、3回分まとめて送られる', async () => {
      const egg = createEggRecord(); // 全て未通知
      const repo = createMockRepository([egg]);
      const push = createMockPushClient();
      const today = addDays(PURCHASE_DATE, 21); // 2026-07-22

      const result = await sendReminders(repo, push, today);

      expect(push.pushMessage).toHaveBeenCalledTimes(3);
      expect(repo.markNotified).toHaveBeenCalledTimes(3);
      expect(result.notifiedCount).toBe(3);
    });
  });

  describe('通知送信エラーのハンドリング', () => {
    it('push 送信が失敗しても他のユーザーの処理が止まらない', async () => {
      const user1 = createEggRecord({ userId: 'U_user1_abcdefghi' });
      const user2 = createEggRecord({ userId: 'U_user2_abcdefghi' });
      const repo = createMockRepository([user1, user2]);
      const push = createMockPushClient();
      const today = addDays(PURCHASE_DATE, 7);

      // user1 の push だけエラーを投げる
      push.pushMessage
        .mockRejectedValueOnce(new Error('LINE API error'))
        .mockResolvedValue(undefined);

      // エラーが上位に伝播しないこと
      await expect(sendReminders(repo, push, today)).resolves.not.toThrow();

      // user2 への push は成功している
      expect(push.pushMessage).toHaveBeenCalledTimes(2);
      expect(repo.markNotified).toHaveBeenCalledTimes(1); // user1 は失敗なので markNotified されない
    });
  });

  describe('複数ユーザーの処理', () => {
    it('複数ユーザーそれぞれに個別に通知が送られる', async () => {
      const userA = createEggRecord({ userId: 'U_userA_abcdefghi' });
      const userB = createEggRecord({ userId: 'U_userB_abcdefghi' });
      const repo = createMockRepository([userA, userB]);
      const push = createMockPushClient();
      const today = addDays(PURCHASE_DATE, 7);

      const result = await sendReminders(repo, push, today);

      expect(push.pushMessage).toHaveBeenCalledTimes(2);
      expect(result.totalProcessed).toBe(2);
      expect(result.notifiedCount).toBe(2);
    });
  });
});
