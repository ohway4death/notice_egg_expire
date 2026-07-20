import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDbEggRepository } from '../../src/infrastructure/dynamodb-egg-repository';
import type { EggRecord } from '../../src/domain/egg';

// DynamoDBDocumentClient をモック化する
const ddbMock = mockClient(DynamoDBDocumentClient);

// テスト用の卵データ
const mockEgg: EggRecord = {
  userId: 'U1234567890',
  purchaseDate: '2026-07-20',
  expirationDate: '2026-08-19',
  notifiedAt: {},
  registeredAt: '2026-07-20T10:00:00.000Z',
  updatedAt: '2026-07-20T10:00:00.000Z',
};

describe('DynamoDbEggRepository', () => {
  let repository: DynamoDbEggRepository;

  beforeEach(() => {
    // 各テスト前にモックをリセット
    ddbMock.reset();
    repository = new DynamoDbEggRepository(new DynamoDBClient({}));
  });

  describe('findByUserId', () => {
    it('データが存在する場合はEggRecordを返す', async () => {
      ddbMock.on(GetCommand).resolves({ Item: mockEgg });

      const result = await repository.findByUserId('U1234567890');

      expect(result).toEqual(mockEgg);
    });

    it('データが存在しない場合はnullを返す', async () => {
      ddbMock.on(GetCommand).resolves({ Item: undefined });

      const result = await repository.findByUserId('U_NOT_EXIST');

      expect(result).toBeNull();
    });

    it('正しいテーブル名とキーでGetCommandを呼び出す', async () => {
      ddbMock.on(GetCommand).resolves({ Item: mockEgg });

      await repository.findByUserId('U1234567890');

      const calls = ddbMock.commandCalls(GetCommand);
      expect(calls).toHaveLength(1);
      expect(calls[0].args[0].input).toMatchObject({
        TableName: 'notice-egg-expire-eggs',
        Key: { userId: 'U1234567890' },
      });
    });
  });

  describe('save', () => {
    it('卵データを正しく保存する', async () => {
      ddbMock.on(PutCommand).resolves({});

      await repository.save(mockEgg);

      const calls = ddbMock.commandCalls(PutCommand);
      expect(calls).toHaveLength(1);
      expect(calls[0].args[0].input).toMatchObject({
        TableName: 'notice-egg-expire-eggs',
        Item: mockEgg,
      });
    });
  });

  describe('markNotified', () => {
    it('week1の通知済みフラグを更新する', async () => {
      ddbMock.on(UpdateCommand).resolves({});

      await repository.markNotified('U1234567890', 'week1', '2026-07-27T09:00:00.000Z');

      const calls = ddbMock.commandCalls(UpdateCommand);
      expect(calls).toHaveLength(1);
      expect(calls[0].args[0].input).toMatchObject({
        TableName: 'notice-egg-expire-eggs',
        Key: { userId: 'U1234567890' },
        ExpressionAttributeNames: { '#key': 'week1' },
        ExpressionAttributeValues: expect.objectContaining({
          ':sentAt': '2026-07-27T09:00:00.000Z',
        }),
      });
    });

    it('week2の通知済みフラグを更新する', async () => {
      ddbMock.on(UpdateCommand).resolves({});

      await repository.markNotified('U1234567890', 'week2', '2026-08-03T09:00:00.000Z');

      const calls = ddbMock.commandCalls(UpdateCommand);
      expect(calls[0].args[0].input).toMatchObject({
        ExpressionAttributeNames: { '#key': 'week2' },
      });
    });
  });

  describe('findAll', () => {
    it('全件スキャンの結果を返す', async () => {
      const mockItems = [mockEgg, { ...mockEgg, userId: 'U9999999999' }];
      ddbMock.on(ScanCommand).resolves({ Items: mockItems });

      const result = await repository.findAll();

      expect(result).toHaveLength(2);
      expect(result[0].userId).toBe('U1234567890');
      expect(result[1].userId).toBe('U9999999999');
    });

    it('データが0件の場合は空配列を返す', async () => {
      ddbMock.on(ScanCommand).resolves({ Items: [] });

      const result = await repository.findAll();

      expect(result).toEqual([]);
    });
  });
});
