#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { NoticeEggExpireStack } from '../stacks/notice-egg-expire-stack';

const app = new cdk.App();

new NoticeEggExpireStack(app, 'NoticeEggExpireStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? 'ap-northeast-1',
  },
  description: '卵の賞味期限通知アプリ',
});
