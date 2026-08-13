import type { Message, QuickReply } from '@line/bot-sdk';
import type { RegisterEggResult } from '../../application/register-egg';
import type { EggStatusResult } from '../../application/get-egg-status';

/**
 * LINE メッセージ生成モジュール
 *
 * 返信メッセージの組み立てをここに集約し、
 * ハンドラーや application 層がメッセージ形式に依存しないようにする。
 */

/**
 * 「卵登録」受信時のクイックリプライメッセージを生成する
 */
export function buildDateSelectMessage(): Message {
  const quickReply: QuickReply = {
    items: [
      {
        type: 'action',
        action: {
          type: 'message',
          label: '今日',
          text: '今日',
        },
      },
      {
        type: 'action',
        action: {
          type: 'message',
          label: '昨日',
          text: '昨日',
        },
      },
      {
        type: 'action',
        action: {
          type: 'message',
          label: '日付を入力',
          text: '日付を入力（例: 2026-07-20）',
        },
      },
    ],
  };

  return {
    type: 'text',
    text: '購入日を教えてください。',
    quickReply,
  };
}

/**
 * 登録完了メッセージを生成する
 */
export function buildRegistrationCompleteMessage(result: RegisterEggResult & { success: true }): Message {
  const { purchaseDate, expirationDate, notificationDates } = result;

  const text = [
    '✅ 卵を登録しました！',
    '',
    `📅 購入日: ${formatDate(purchaseDate)}`,
    `⏰ 賞味期限: ${formatDate(expirationDate)}`,
    '',
    '📬 通知予定日:',
    `  1週間後: ${formatDate(notificationDates.week1)}`,
    `  2週間後: ${formatDate(notificationDates.week2)}`,
    `  3週間後: ${formatDate(notificationDates.week3)}`,
  ].join('\n');

  return { type: 'text', text };
}

/**
 * 日付フォーマット不正の案内メッセージを生成する
 */
export function buildInvalidDateMessage(): Message {
  return {
    type: 'text',
    text: [
      '日付の形式が正しくありません。',
      '以下のいずれかで入力してください。',
      '',
      '例:',
      '  2026-07-20',
      '  7/20',
      '  今日',
      '  昨日',
    ].join('\n'),
  };
}

/**
 * ヘルプメッセージを生成する（未知のメッセージ受信時）
 */
export function buildHelpMessage(): Message {
  return {
    type: 'text',
    text: [
      '以下のコマンドを使えます。',
      '',
      '📦 卵登録 → 購入日を登録します',
      '📋 確認   → 現在の卵の状態を確認します',
    ].join('\n'),
  };
}

/**
 * YYYY-MM-DD を M月D日 形式に変換する
 */
function formatDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${year}年${month}月${day}日`;
}

/**
 * 卵が未登録の場合のメッセージを生成する
 */
export function buildNoEggMessage(): Message {
  return {
    type: 'text',
    text: [
      'まだ卵が登録されていません。',
      '',
      '「卵登録」と送って購入日を登録してください。',
    ].join('\n'),
  };
}

/**
 * 卵の状態表示メッセージを生成する
 */
export function buildEggStatusMessage(status: EggStatusResult & { found: true }): Message {
  const { purchaseDate, expirationDate, remainingDays, notificationDates } = status;

  const remainingText = buildRemainingDaysText(remainingDays);

  const text = [
    '🥚 現在の卵の状態',
    '',
    `📅 購入日: ${formatDate(purchaseDate)}`,
    `⏰ 賞味期限: ${formatDate(expirationDate)}`,
    `⏳ 残り日数: ${remainingText}`,
    '',
    '📬 通知予定日:',
    `  1週間後: ${formatDate(notificationDates.week1)}`,
    `  2週間後: ${formatDate(notificationDates.week2)}`,
    `  3週間後: ${formatDate(notificationDates.week3)}`,
  ].join('\n');

  return { type: 'text', text };
}

/**
 * 残り日数のテキスト表現を生成する
 */

/**
 * 未許可ユーザーへのメッセージを生成する
 */
export function buildUnauthorizedMessage(): Message {
  return {
    type: 'text',
    text: '申し訳ございません。\nこのアカウントは利用が許可されていません。\n\nご利用を希望される場合は、管理者にお問い合わせください。',
  };
}
function buildRemainingDaysText(remainingDays: number): string {
  if (remainingDays < 0) {
    return `期限切れ（${Math.abs(remainingDays)}日前に切れました）`;
  }
  if (remainingDays === 0) {
    return '残り0日（今日が期限です）';
  }
  return `残り${remainingDays}日`;
}
