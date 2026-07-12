# Project Structure

## Architectural Principles
- LINEとの入出力と業務ロジックを分離する
- 業務ロジックとAWS実装詳細を分離する
- 永続化処理は repository 抽象を通して扱う
- 通知処理はWebhook処理と独立させる
- 将来のUI追加に備え、LINE依存コードを局所化する

## Expected Architecture Style
- 小規模なサーバーレスアプリケーションとして構成する
- handler, application, domain, infrastructure, adapters を分離する
- AWSのイベント入口ごとに handler を分ける
- 外部サービス依存は adapter または infrastructure に閉じ込める

## Suggested Directory Layout
- `src/handlers/`
  - Lambda のエントリポイント
  - 例: `webhook-handler.ts`, `notification-handler.ts`, `health-handler.ts`
- `src/adapters/line/`
  - LINE Messaging API の入出力変換
  - reply message, push message, webhook event parsing
- `src/application/`
  - ユースケース層
  - 例: `register-egg`, `list-eggs`, `calculate-expiration`, `send-reminders`
- `src/domain/`
  - エンティティ、値オブジェクト、ドメインサービス、ドメインルール
- `src/infrastructure/`
  - DynamoDB repository 実装
  - AWS SDK を使った外部連携実装
- `src/config/`
  - 環境変数、設定値、設定読み込み
- `src/shared/`
  - 共通ユーティリティ、型、定数、ロガー
- `infra/`
  - AWS CDK や Terraform などの IaC
- `tests/`
  - `unit/`, `integration/` を分けて配置

## Responsibility Rules
- handlers はイベント受信、入力検証、レスポンス変換に集中する
- application は処理の流れとユースケース単位の調停を担当する
- domain はビジネスルールを保持し、外部ライブラリへの依存を最小化する
- infrastructure はDynamoDBやEventBridgeなどの具体実装を持つ
- adapters はLINEなど外部I/Oとの形式差を吸収する
- shared は横断的な共通処理だけを置き、業務知識は持たせない

## File Design Rules
- 1ファイル1責務を基本とする
- handler から repository 実装を直接呼び出しすぎない
- 日付計算ロジックは domain または application に置く
- LINEメッセージ生成は専用モジュールに分ける
- 設定値は直参照せず config モジュール経由で扱う

## Naming Conventions
- handler は `*-handler.ts` とする
- use case は動詞始まりの名前にする
- repository の抽象は `XxxRepository`、実装は `DynamoDbXxxRepository` のように命名する
- LINE関連の変換処理は `line-` 接頭辞または `Line` 接頭辞で明示する
- 日付や通知判定など重要なルールは名前だけで意図が伝わるようにする

## Testing Structure
- `tests/unit/` では domain と application を重点的に検証する
- `tests/integration/` では LINE webhook, DynamoDB, 通知連携を検証する
- 日付計算、通知境界日、重複通知防止は境界値テストを行う
- handler のテストでは署名検証や入力不備時の応答も確認する

## Change Management Principles
- 機能追加時は、まず domain と application の責務を確認する
- LINE仕様変更やAWSサービス差し替えがあっても、業務ロジックへの影響を最小化する
- 新しい外部依存を追加する場合は adapter または infrastructure に閉じ込める
- 将来の多食材対応を見越しても、初期段階で過度な抽象化はしない

## Infrastructure Boundaries
- IaC とアプリケーションコードは分離する
- IAM, Lambda, DynamoDB, EventBridge, Parameter Store などの定義は `infra/` に置く
- 環境ごとの差異はコード分岐ではなく設定とIaCで管理する

## Avoid
- handlers に業務ロジックを集約すること
- domain からAWS SDKやLINE SDKへ直接依存すること
- 永続化の都合をそのままドメインモデルへ持ち込むこと
- ファイル数を減らすために責務を混在させること