import { getEggStatus, calcRemainingDays } from '../../src/application/get-egg-status';
import type { EggRepository } from '../../src/domain/egg-repository';
import type { EggRecord } from '../../src/domain/egg';

function createMockRepository(existing?: EggRecord): jest.Mocked<EggRepository> {
  return {
    findByUserId: jest.fn().mockResolvedValue(existing ?? null),
    save: jest.fn().mockResolvedValue(undefined),
    markNotified: jest.fn().mockResolvedValue(undefined),
    findAll: jest.fn().mockResolvedValue([]),
  };
}

const TEST_USER_ID = 'U1234567890abcdef';

const mockEgg: EggRecord = {
  userId: TEST_USER_ID,
  purchaseDate: '2026-07-20',
  expirationDate: '2026-08-19',
  notifiedAt: {},
  registeredAt: '2026-07-20T10:00:00.000Z',
  updatedAt: '2026-07-20T10:00:00.000Z',
};

describe('getEggStatus', () => {
  describe('卵が登録されている場合', () => {
    it('found: true と卵の情報を返す', async () => {
      const repo = createMockRepository(mockEgg);
      const result = await getEggStatus(TEST_USER_ID, repo, '2026-07-25');

      expect(result.found).toBe(true);
      if (result.found) {
        expect(result.purchaseDate).toBe('2026-07-20');
        expect(result.expirationDate).toBe('2026-08-19');
        expect(result.remainingDays).toBe(25); // 2026-08-19 - 2026-07-25 = 25日
        expect(result.notificationDates).toEqual({
          week1: '2026-07-27',
          week2: '2026-08-03',
          week3: '2026-08-10',
        });
      }
    });

    it('今日が賞味期限当日のとき残り日数は0になる', async () => {
      const repo = createMockRepository(mockEgg);
      const result = await getEggStatus(TEST_USER_ID, repo, '2026-08-19');

      expect(result.found).toBe(true);
      if (result.found) {
        expect(result.remainingDays).toBe(0);
      }
    });

    it('賞味期限が切れている場合は負の残り日数を返す', async () => {
      const repo = createMockRepository(mockEgg);
      const result = await getEggStatus(TEST_USER_ID, repo, '2026-08-20');

      expect(result.found).toBe(true);
      if (result.found) {
        expect(result.remainingDays).toBe(-1);
      }
    });

    it('3日前に切れていれば残り日数は -3 になる', async () => {
      const repo = createMockRepository(mockEgg);
      const result = await getEggStatus(TEST_USER_ID, repo, '2026-08-22');

      expect(result.found).toBe(true);
      if (result.found) {
        expect(result.remainingDays).toBe(-3);
      }
    });
  });

  describe('卵が未登録の場合', () => {
    it('found: false を返す', async () => {
      const repo = createMockRepository(); // データなし
      const result = await getEggStatus(TEST_USER_ID, repo, '2026-07-25');

      expect(result.found).toBe(false);
    });

    it('repository.findByUserId が正しい userId で呼ばれる', async () => {
      const repo = createMockRepository();
      await getEggStatus(TEST_USER_ID, repo, '2026-07-25');

      expect(repo.findByUserId).toHaveBeenCalledWith(TEST_USER_ID);
    });
  });
});

describe('calcRemainingDays', () => {
  it('期限まで30日ある場合は30を返す', () => {
    expect(calcRemainingDays('2026-07-20', '2026-08-19')).toBe(30);
  });

  it('今日が期限当日の場合は0を返す', () => {
    expect(calcRemainingDays('2026-08-19', '2026-08-19')).toBe(0);
  });

  it('1日過ぎた場合は-1を返す', () => {
    expect(calcRemainingDays('2026-08-20', '2026-08-19')).toBe(-1);
  });

  it('月をまたぐ計算が正しい（7/20 → 8/19 = 30日）', () => {
    expect(calcRemainingDays('2026-07-20', '2026-08-19')).toBe(30);
  });
});
