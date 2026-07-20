import type { EggRecord, NotificationKey } from './egg';

/**
 * 卵データの repository インターフェース
 *
 * DynamoDB などの具体的な実装の詳細をドメイン層から隠蔽する。
 * テスト時はこのインターフェースに対してモックを作成する。
 */
export interface EggRepository {
  /**
   * ユーザーIDで卵データを取得する
   * データが存在しない場合は null を返す
   */
  findByUserId(userId: string): Promise<EggRecord | null>;

  /**
   * 卵データを保存する（存在する場合は上書き）
   */
  save(egg: EggRecord): Promise<void>;

  /**
   * 通知済みフラグを更新する
   * @param userId 対象ユーザーID
   * @param key 通知キー（week1 | week2 | week3）
   * @param sentAt 通知を送信した日時（ISO8601）
   */
  markNotified(userId: string, key: NotificationKey, sentAt: string): Promise<void>;

  /**
   * 通知対象となりうる全ユーザーの卵データを取得する
   * （定期通知ジョブで使用）
   */
  findAll(): Promise<EggRecord[]>;
}
