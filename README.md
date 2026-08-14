# notice-egg-expire

卵の購入日を登録し、賞味期限が近づいたときに LINE で通知を送るアプリケーションです。

ユーザーは LINE で「卵登録」を実行し、購入日を登録します。購入日をもとに賞味期限と通知タイミングを計算し、定期的に LINE へメッセージを送信します。

---

## 概要

このアプリは、AWS のサーバーレス構成を使って動作する TypeScript 製の LINE Bot です。

主な目的:

- LINE 上で卵の購入日を登録する
- 賞味期限を自動計算する
- 購入日から一定期間ごとに通知を送る
- 通知済み状態を DynamoDB に保持する

---

## 動作イメージ

```text
ユーザー
  │
  │ LINEメッセージ
  ▼
API Gateway HTTP API
  │
  ▼
Lambda: webhook handler
  │
  ├─ LINE署名検証
  ├─ ユーザー認証
  ├─ 日付入力判定
  ├─ 購入日登録
  └─ 状態確認
      │
      ▼
  DynamoDB
      │
      │ 購入日 / 賞味期限 / 通知済み状態を保存
      ▼
EventBridge Scheduler
      │
      ▼
Lambda: notification handler
      │
      ├─ 全ユーザーの卵データを取得
      ├─ 通知日を計算
      ├─ 条件に合うユーザーを抽出
      └─ LINE Push APIで通知
```

---

## 技術スタック

### 実行基盤

- TypeScript
- Node.js 20
- AWS CDK
- AWS Lambda
- API Gateway HTTP API
- Amazon DynamoDB
- EventBridge Scheduler
- Amazon CloudWatch Logs
- AWS Systems Manager Parameter Store

### 外部サービス

- LINE Messaging API
  - Webhook 受信
  - Reply API
  - Push API

### 開発・検証

- Jest
- ts-jest
- ESLint
- Prettier

---

## どのような構成で動いているか

### 1. Webhook で LINE から入力を受け取る

LINE からのメッセージは API Gateway 経由で Lambda に届きます。

- [src/handlers/webhook-handler.ts](src/handlers/webhook-handler.ts)
- [infra/stacks/notice-egg-expire-stack.ts](infra/stacks/notice-egg-expire-stack.ts)

この Lambda は次の責務を持ちます。

- 署名検証: x-line-signature を確認して改ざんを防ぐ
- ユーザー認証: 許可済みユーザーだけを受け付ける
- テキスト解釈: 「卵登録」「確認」「今日」「昨日」などを判定
- 卵情報の保存: 購入日を DynamoDB に保存
- 状態確認: 登録済み卵データの確認

LINE の入力を受けるだけでなく、返信もここで行います。

### 2. DynamoDB に卵情報を保持する

ユーザーごとに 1 レコードを持ちます。

- userId
- purchaseDate
- expirationDate
- notifiedAt
- registeredAt
- updatedAt

関連:

- [src/domain/egg.ts](src/domain/egg.ts)
- [src/infrastructure/dynamodb-egg-repository.ts](src/infrastructure/dynamodb-egg-repository.ts)

DynamoDB には、短期間でのスケーラビリティと低コスト運用が利点です。今回は個人利用前提のため、オンデマンド課金を採用しています。

### 3. 毎日定期実行で通知を送る

EventBridge Scheduler が毎朝 JST 9:00 に Notification Lambda を起動します。

- [infra/stacks/notice-egg-expire-stack.ts](infra/stacks/notice-egg-expire-stack.ts)
- [src/handlers/notification-handler.ts](src/handlers/notification-handler.ts)

Notification Lambda は以下を行います。

- 全ユーザー分の卵データを DynamoDB から取得
- 購入日を基に通知予定日を計算
- まだ通知していないタイミングか判定
- 条件に合うユーザーに LINE Push API で送信

通知済み状態は `notifiedAt.week1` / `week2` / `week3` のように保持します。

### 4. 秘密情報は SSM Parameter Store で管理する

LINE のチャンネルシークレットやトークン、許可ユーザー一覧は SSM に保存し、Lambda から動的に取得します。

- [src/config/index.ts](src/config/index.ts)

これにより、ソースコードに秘密キーを埋め込まず、AWS のセキュアな設定管理を利用できます。

---

## アプリケーションの責務分離

このコードは、以下のような責務に分かれています。

### Domain

- 卵データモデル
- 賞味期限計算
- 通知タイミング計算

関連:

- [src/domain/egg.ts](src/domain/egg.ts)

### Application

- 卵の登録
- 状態確認
- 通知送信

関連:

- [src/application/register-egg.ts](src/application/register-egg.ts)
- [src/application/get-egg-status.ts](src/application/get-egg-status.ts)
- [src/application/send-reminders.ts](src/application/send-reminders.ts)

### Adapters

- LINE SDK の呼び出し
- Webhook の検証と解析
- メッセージ文字列の組み立て

関連:

- [src/adapters/line](src/adapters/line)

### Infrastructure

- DynamoDB の実装
- 永続化処理

関連:

- [src/infrastructure/dynamodb-egg-repository.ts](src/infrastructure/dynamodb-egg-repository.ts)

このような分離により、LINE や DynamoDB の実装変更がドメインロジックに影響しにくくなっています。

---

## 主要なサービス一覧

| 項目             | 利用サービス          | 役割                       |
| ---------------- | --------------------- | -------------------------- |
| 入口             | API Gateway HTTP API  | LINE からの webhook を受信 |
| 実行環境         | AWS Lambda            | メッセージ処理と通知処理   |
| データ保存       | DynamoDB              | 卵データの管理             |
| 定期実行         | EventBridge Scheduler | 毎日通知処理を実行         |
| シークレット管理 | SSM Parameter Store   | LINE トークンと設定管理    |
| ログ             | CloudWatch Logs       | 実行ログの保持             |
| 通知             | LINE Messaging API    | Reply / Push 通知          |
| IaC              | AWS CDK               | インフラ定義               |

---

## 依存関係の要点

- `@aws-sdk/client-dynamodb` と `@aws-sdk/lib-dynamodb`
  - DynamoDB への読み書き
- `@aws-sdk/client-ssm`
  - パラメータ取得
- `@line/bot-sdk`
  - LINE API の利用
- `aws-cdk` / `aws-cdk-lib`
  - AWS インフラ定義

関連:

- [package.json](package.json)

---

## このスタックの特徴

### メリット

- サーバーを常時運用しなくてよい
- コストを抑えやすい
- LINE との連携が簡単
- 扱うデータが少なく、DynamoDB で十分
- 定期通知をスケジューラで簡潔に実装できる

### 想定される使い方

- 1人用の卵管理アプリ
- 家族の買い物管理の補助
- 賞味期限管理の自動通知

---

## 開発フローのイメージ

```text
TypeScriptコード
  ↓
AWS CDK でインフラ定義
  ↓
cdk deploy
  ↓
Lambda / API Gateway / DynamoDB / Scheduler が作成
  ↓
LINE Developers で Webhook URL を登録
  ↓
LINE からメッセージを受け取る
  ↓
通知が定期的に送信される
```

---

## まとめ

このアプリは、LINE を入口にしたシンプルなサーバーレス通知サービスです。

- LINE で入力を受け取る
- DynamoDB に保存する
- Scheduler で定期実行する
- Lambda が通知判定を行う
- LINE Push API でユーザーへ通知する

という流れで構成されています。
