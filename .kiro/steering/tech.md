# Technology Stack

## Frontend
- ユーザー向けフロントエンドはLINEを使用する
- LINE Messaging API を利用してメッセージ受信、返信、通知を行う
- 初期段階では LINE Bot を主インターフェースとし、LIFF アプリは必須としない

## Backend Strategy
- バックエンドの詳細実装は未確定だが、低コストかつ低運用負荷を優先する
- 第一候補はAWSのサーバーレス構成とする
- 常時起動のサーバーを前提にしない
- 小規模利用でコストが読める構成を優先する

## Preferred AWS Services
- Compute: AWS Lambda
- HTTP Endpoint: API Gateway または Lambda Function URL
- Data Store: Amazon DynamoDB
- Scheduled Processing: Amazon EventBridge または EventBridge Scheduler
- Logging and Monitoring: Amazon CloudWatch
- Secrets and Config: AWS Systems Manager Parameter Store または AWS Secrets Manager

## Technology Principles
- マネージドサービスを優先し、運用対象を増やしすぎない
- 従量課金ベースで始められるサービスを優先する
- 初期版ではRDBやコンテナ運用を前提にしない
- バックエンドの各機能は疎結合に保つ
- LINE依存コードと業務ロジックを分離する

## Implementation Preferences
- バックエンド実装言語は TypeScript を第一候補とする
- 日付計算は標準化されたユーティリティで扱う
- タイムゾーンは Asia/Tokyo を標準とする
- LINE Webhook の署名検証を必須とする
- 通知処理はWebhook応答処理から分離する
- 環境変数は設定モジュール経由で参照する

## Data Persistence Principles
- ユーザーごとの卵在庫、登録日、期限日、通知状態を永続化する
- 初期版では単純なキーアクセスで扱えるデータモデルを優先する
- 永続化の詳細実装は repository 層で吸収する
- スキーマ変更に備え、1件ごとの責務を明確にしたデータ構造を採用する

## Notification Principles
- 通知は定期実行ジョブで判定することを基本とする
- 同一内容の重複通知を避ける
- 通知タイミングのルールはコードに直書きしすぎず、変更しやすく保つ
- 通知失敗時は再試行または運用確認しやすいログを残す

## Quality Standards
- lint, format, test を通ることを標準とする
- 日付計算、通知判定、入力解釈は重点的にテストする
- 例外は握りつぶさず、ユーザー向けメッセージと運用ログを分けて扱う
- 重要な処理では構造化ログを優先する

## Security Standards
- チャネルアクセストークンやシークレットはコードに直書きしない
- 署名検証を省略しない
- 個人情報や秘密情報をログへ出しすぎない
- IAM 権限は最小権限を原則とする

## Cost Guidelines
- 個人開発で継続できるコストを優先する
- 無料枠や低額運用が見込める構成を優先する
- VPC が不要な構成ではVPCを使わない
- NAT Gateway のような固定費が大きい構成は初期段階では避ける

## Delivery Priorities
1. LINE Webhook を正しく受け取れること
2. 卵データを保存できること
3. 期限計算が正しいこと
4. 通知が適切に送られること
5. 障害時に調査できるログと監視があること

## Open Decisions
- API Gateway と Lambda Function URL のどちらを採用するか
- Lambda ハンドラを素の実装にするか、軽量フレームワークを使うか
- 通知を全件走査で行うか、個別スケジュールで行うか
- 将来的に LIFF やWeb管理画面を追加するか
- 賞味期限計算を固定日数で扱うか、ユーザー入力優先にするか

## Avoid
- 初期段階での過剰なマイクロサービス分割
- 初期段階でのECS、EC2、RDS前提の構成
- UI層に日付計算や通知判定を埋め込むこと
- 一時的な実装をそのまま本番構成にすること