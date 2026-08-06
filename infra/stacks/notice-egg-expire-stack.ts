import * as cdk from 'aws-cdk-lib';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as apigwv2Integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as scheduler from 'aws-cdk-lib/aws-scheduler';
import { Construct } from 'constructs';
import * as path from 'path';

/**
 * 卵の賞味期限通知アプリのメインスタック
 */
export class NoticeEggExpireStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ---- DynamoDB: 卵データテーブル ----
    const eggTable = new dynamodb.Table(this, 'EggTable', {
      tableName: 'notice-egg-expire-eggs',
      partitionKey: {
        name: 'userId',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST, // オンデマンド（低コスト運用）
      removalPolicy: cdk.RemovalPolicy.RETAIN, // 誤削除防止のためテーブルは残す
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: false }, // 個人開発では不要
    });

    // ---- CloudWatch Logs ----
    const webhookLogGroup = new logs.LogGroup(this, 'WebhookLambdaLogGroup', {
      logGroupName: '/aws/lambda/notice-egg-expire-webhook',
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // ---- Lambda: Webhook ハンドラー ----
    // NodejsFunction を使うことで esbuild が TypeScript を自動でバンドル・トランスパイルする
    const webhookLambda = new lambdaNodejs.NodejsFunction(this, 'WebhookLambda', {
      functionName: 'notice-egg-expire-webhook',
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../../src/handlers/webhook-handler.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
      environment: {
        NODE_ENV: 'production',
        AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
        EGG_TABLE_NAME: eggTable.tableName,
      },
      logGroup: webhookLogGroup,
      bundling: {
        minify: false,
        sourceMap: true,
        externalModules: [],
      },
    });

    // ---- IAM: SSM Parameter Store の読み取り権限 ----
    webhookLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ssm:GetParameter'],
        resources: [
          `arn:aws:ssm:${this.region}:${this.account}:parameter/notice-egg-expire/*`,
        ],
      }),
    );

    // ---- IAM: DynamoDB 読み書き権限 ----
    eggTable.grantReadWriteData(webhookLambda);

    // ---- API Gateway HTTP API ----
    const httpApi = new apigwv2.HttpApi(this, 'WebhookHttpApi', {
      apiName: 'notice-egg-expire-api',
      description: '卵の賞味期限通知アプリ - LINE Webhook エンドポイント',
    });

    httpApi.addRoutes({
      path: '/webhook',
      methods: [apigwv2.HttpMethod.POST],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'WebhookIntegration',
        webhookLambda,
      ),
    });

    // ---- CloudWatch Logs: 通知 Lambda ----
    const notificationLogGroup = new logs.LogGroup(this, 'NotificationLambdaLogGroup', {
      logGroupName: '/aws/lambda/notice-egg-expire-notification',
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // ---- Lambda: 通知ハンドラー ----
    const notificationLambda = new lambdaNodejs.NodejsFunction(this, 'NotificationLambda', {
      functionName: 'notice-egg-expire-notification',
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../../src/handlers/notification-handler.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(60),
      memorySize: 256,
      environment: {
        NODE_ENV: 'production',
        AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
        EGG_TABLE_NAME: eggTable.tableName,
      },
      logGroup: notificationLogGroup,
      bundling: {
        minify: false,
        sourceMap: true,
        externalModules: [],
      },
    });

    // ---- IAM: 通知 Lambda に SSM 読み取り権限 ----
    notificationLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ssm:GetParameter'],
        resources: [
          `arn:aws:ssm:${this.region}:${this.account}:parameter/notice-egg-expire/*`,
        ],
      }),
    );

    // ---- IAM: 通知 Lambda に DynamoDB 読み書き権限 ----
    eggTable.grantReadWriteData(notificationLambda);

    // ---- IAM: EventBridge Scheduler が通知 Lambda を invoke するロール ----
    const schedulerRole = new iam.Role(this, 'NotificationSchedulerRole', {
      assumedBy: new iam.ServicePrincipal('scheduler.amazonaws.com'),
    });
    notificationLambda.grantInvoke(schedulerRole);

    // ---- EventBridge Scheduler: 毎朝 JST 9:00（UTC 0:00）に実行 ----
    new scheduler.CfnSchedule(this, 'NotificationSchedule', {
      name: 'notice-egg-expire-daily-notification',
      description: '毎朝 JST 9:00 に卵の期限通知 Lambda を実行する',
      scheduleExpression: 'cron(0 0 * * ? *)', // UTC 0:00 = JST 9:00
      scheduleExpressionTimezone: 'UTC',
      flexibleTimeWindow: {
        mode: 'OFF', // 指定時刻ちょうどに実行
      },
      target: {
        arn: notificationLambda.functionArn,
        roleArn: schedulerRole.roleArn,
      },
      state: 'ENABLED',
    });

    // ---- Outputs ----
    new cdk.CfnOutput(this, 'WebhookUrl', {
      value: `${httpApi.apiEndpoint}/webhook`,
      description: 'LINE Webhook URL（LINE Developers に登録するURL）',
    });

    new cdk.CfnOutput(this, 'WebhookLambdaArn', {
      value: webhookLambda.functionArn,
      description: 'Webhook Lambda ARN',
    });

    new cdk.CfnOutput(this, 'EggTableName', {
      value: eggTable.tableName,
      description: '卵データ DynamoDB テーブル名',
    });
  }
}
