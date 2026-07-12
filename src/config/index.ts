import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import { logger } from '../shared/logger';

const ssmClient = new SSMClient({ region: process.env.AWS_REGION ?? 'ap-northeast-1' });

/**
 * SSM Parameter Store からパラメータを取得する
 * SecureString にも対応（WithDecryption: true）
 */
async function getParameter(name: string): Promise<string> {
  const command = new GetParameterCommand({
    Name: name,
    WithDecryption: true,
  });
  const response = await ssmClient.send(command);
  const value = response.Parameter?.Value;
  if (!value) {
    throw new Error(`SSM parameter not found: ${name}`);
  }
  return value;
}

export type AppConfig = {
  lineChannelSecret: string;
  lineChannelAccessToken: string;
};

// Lambda のコールドスタート時に1回だけ取得してキャッシュする
let cachedConfig: AppConfig | null = null;

/**
 * アプリケーション設定を取得する
 * 初回はSSMから取得し、以降はキャッシュを返す
 */
export async function getConfig(): Promise<AppConfig> {
  if (cachedConfig) {
    return cachedConfig;
  }

  logger.info('Loading config from SSM Parameter Store');

  const [lineChannelSecret, lineChannelAccessToken] = await Promise.all([
    getParameter('/notice-egg-expire/line-channel-secret'),
    getParameter('/notice-egg-expire/line-channel-access-token'),
  ]);

  cachedConfig = { lineChannelSecret, lineChannelAccessToken };
  logger.info('Config loaded successfully');

  return cachedConfig;
}
