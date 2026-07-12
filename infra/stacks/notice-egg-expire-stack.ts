import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';

/**
 * 卵の賞味期限通知アプリのメインスタック
 * Lambda、DynamoDB、API Gateway、EventBridgeをまとめて定義する
 */
export class NoticeEggExpireStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // TODO: 以下を順次追加していく
    // - DynamoDB テーブル
    // - Lambda 関数（webhook, notification）
    // - API Gateway または Lambda Function URL
    // - EventBridge スケジュール
    // - SSM Parameter Store 参照

    // スタックが空だとcdk synthが失敗するため、仮のCfnOutputを置く
    new cdk.CfnOutput(this, 'StackName', {
      value: this.stackName,
      description: 'Stack name',
    });
  }
}
