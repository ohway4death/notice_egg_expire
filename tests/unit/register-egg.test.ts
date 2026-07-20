import { registerEgg } from '../../src/application/register-egg';
import type { EggRepository } from '../../src/domain/egg-repository';
import type { EggRecord } from '../../src/domain/egg';

/** EggRepository のモック実装 */
function createMockRepository(existing?: EggRecord): jest.Mocked<EggRepository> {
  return {
    findByUserId: jest.fn().mockResolvedValue(existing ?? null),
    save: jest.fn().mockResolvedValue(undefined),
    markNotified: jest.fn().mockResolvedValue(undefined),
    findAll: jest.fn().mockResolvedValue([]),
  };
}

const FIXED_NOW = new Date('2026-07-20T10:00:00.000Z');
const TEST_USER_ID = 'U1234567890abcdef';

describe('registerEgg', () => {
  describe('成功ケース', () => {
    it('「今日」を入力すると今日の日付で卵が登録される', async () => {
      const repo = createMockRepository();
      const result = await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '今日' },
        repo,
        FIXED_NOW,
      );

      expect(result.success).toBe(true);
      if (result.success) {
        // FIXED_NOW の JST 日付（UTC+9 で 2026-07-20T19:00:00 = 2026-07-20）
        expect(result.purchaseDate).toBe('2026-07-20');
        expect(result.expirationDate).toBe('2026-08-19');
        expect(result.notificationDates).toEqual({
          week1: '2026-07-27',
          week2: '2026-08-03',
          week3: '2026-08-10',
        });
      }
    });

    it('「昨日」を入力すると昨日の日付で卵が登録される', async () => {
      const repo = createMockRepository();
      const result = await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '昨日' },
        repo,
        FIXED_NOW,
      );

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.purchaseDate).toBe('2026-07-19');
        expect(result.expirationDate).toBe('2026-08-18');
      }
    });

    it('YYYY-MM-DD 形式の日付を入力すると卵が登録される', async () => {
      const repo = createMockRepository();
      const result = await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '2026-07-15' },
        repo,
        FIXED_NOW,
      );

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.purchaseDate).toBe('2026-07-15');
        expect(result.expirationDate).toBe('2026-08-14');
        expect(result.notificationDates.week1).toBe('2026-07-22');
        expect(result.notificationDates.week2).toBe('2026-07-29');
        expect(result.notificationDates.week3).toBe('2026-08-05');
      }
    });

    it('MM/DD 形式の日付を入力すると卵が登録される', async () => {
      const repo = createMockRepository();
      const result = await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '7/20' },
        repo,
        FIXED_NOW,
      );

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.purchaseDate).toBe('2026-07-20');
      }
    });

    it('登録時に repository.save が呼ばれる', async () => {
      const repo = createMockRepository();
      await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '2026-07-20' },
        repo,
        FIXED_NOW,
      );

      expect(repo.save).toHaveBeenCalledTimes(1);
      const savedEgg = repo.save.mock.calls[0][0] as EggRecord;
      expect(savedEgg.userId).toBe(TEST_USER_ID);
      expect(savedEgg.purchaseDate).toBe('2026-07-20');
      expect(savedEgg.notifiedAt).toEqual({});
    });

    it('既存の卵データがある場合も上書き保存される', async () => {
      const existingEgg: EggRecord = {
        userId: TEST_USER_ID,
        purchaseDate: '2026-06-01',
        expirationDate: '2026-07-01',
        notifiedAt: { week1: '2026-06-08T09:00:00.000Z' },
        registeredAt: '2026-06-01T10:00:00.000Z',
        updatedAt: '2026-06-08T09:00:00.000Z',
      };
      const repo = createMockRepository(existingEgg);

      const result = await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '2026-07-20' },
        repo,
        FIXED_NOW,
      );

      expect(result.success).toBe(true);
      expect(repo.save).toHaveBeenCalledTimes(1);
      // 通知済みフラグがリセットされた新しいレコードが保存される
      const savedEgg = repo.save.mock.calls[0][0] as EggRecord;
      expect(savedEgg.purchaseDate).toBe('2026-07-20');
      expect(savedEgg.notifiedAt).toEqual({});
    });
  });

  describe('失敗ケース', () => {
    it('不正な日付形式では success: false が返る', async () => {
      const repo = createMockRepository();
      const result = await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '不正な入力' },
        repo,
        FIXED_NOW,
      );

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.reason).toBe('invalid_date');
      }
    });

    it('不正な日付形式では repository.save が呼ばれない', async () => {
      const repo = createMockRepository();
      await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '2026-13-01' },
        repo,
        FIXED_NOW,
      );

      expect(repo.save).not.toHaveBeenCalled();
    });

    it('空文字では success: false が返る', async () => {
      const repo = createMockRepository();
      const result = await registerEgg(
        { userId: TEST_USER_ID, rawDateInput: '' },
        repo,
        FIXED_NOW,
      );

      expect(result.success).toBe(false);
    });
  });
});
