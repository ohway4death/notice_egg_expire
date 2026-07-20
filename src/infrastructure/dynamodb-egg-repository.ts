import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import type { EggRepository } from '../domain/egg-repository';
import type { EggRecord, NotificationKey } from '../domain/egg';
import { logger } from '../shared/logger';

const TABLE_NAME = process.env.EGG_TABLE_NAME ?? 'notice-egg-expire-eggs';

/**
 * DynamoDB を使った EggRepository の実装
 */
export class DynamoDbEggRepository implements EggRepository {
  private readonly client: DynamoDBDocumentClient;

  constructor(dynamoDbClient?: DynamoDBClient) {
    const baseClient =
      dynamoDbClient ??
      new DynamoDBClient({
        region: process.env.AWS_REGION ?? 'ap-northeast-1',
      });
    this.client = DynamoDBDocumentClient.from(baseClient, {
      marshallOptions: {
        removeUndefinedValues: true,
      },
    });
  }

  async findByUserId(userId: string): Promise<EggRecord | null> {
    const result = await this.client.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { userId },
      }),
    );

    if (!result.Item) {
      logger.info('Egg not found', { userId: userId.slice(0, 4) + '***' });
      return null;
    }

    logger.info('Egg found', { userId: userId.slice(0, 4) + '***' });
    return result.Item as EggRecord;
  }

  async save(egg: EggRecord): Promise<void> {
    await this.client.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: egg,
      }),
    );
    logger.info('Egg saved', { userId: egg.userId.slice(0, 4) + '***' });
  }

  async markNotified(userId: string, key: NotificationKey, sentAt: string): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { userId },
        UpdateExpression: 'SET notifiedAt.#key = :sentAt, updatedAt = :updatedAt',
        ExpressionAttributeNames: {
          '#key': key,
        },
        ExpressionAttributeValues: {
          ':sentAt': sentAt,
          ':updatedAt': new Date().toISOString(),
        },
        // レコードが存在しない場合は更新しない
        ConditionExpression: 'attribute_exists(userId)',
      }),
    );
    logger.info('Notified flag updated', {
      userId: userId.slice(0, 4) + '***',
      key,
    });
  }

  async findAll(): Promise<EggRecord[]> {
    const result = await this.client.send(
      new ScanCommand({
        TableName: TABLE_NAME,
      }),
    );

    const items = (result.Items ?? []) as EggRecord[];
    logger.info('findAll completed', { count: items.length });
    return items;
  }
}
