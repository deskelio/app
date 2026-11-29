import type en from './en';

export default {
    admin: {
        title: 'ユーザー管理',
        adminOnly: '管理者専用',
        users: 'ユーザー',
        statusLabel: 'アカウントの状態',
        status: {
            all: 'すべてのアカウント',
            active: '有効',
            disabled: '無効',
        },
        disableAccount: 'アカウントを無効化',
        disableHelp: '無効なユーザーはログインできません。既存のセッションはすべて無効になります。',
        selfDisableWarning: '自分のアカウントを無効にすると、直ちにアクセスできなくなります。',
        searchLabel: 'ユーザーを検索',
        searchPlaceholder: 'ユーザー名、表示名、または正確なID…',
        search: '検索',
        refresh: '更新',
        noUsers: 'ユーザーが見つかりません',
        results_one: '{{count}}人のユーザー',
        results_other: '{{count}}人のユーザー',
        editUser: '{{username}}を編集',
        displayName: '表示名',
        flagsTitle: '権限 / フラグ',
        flags: {
            ADMIN: '管理者',
        },
        flagValue: 'フラグ：{{value}}',
        member: 'ユーザー',
        selfDemoteWarning: '自分の管理者権限を解除すると、このページへのアクセスが直ちに失われます。',
        confirmDelete: '{{username}}を削除しますか？',
        deleteWarning:
            'アカウント、タスク、セッションは直ちに完全削除されます。この操作は取り消せません。自分のアカウントを削除するとログアウトされます。',
        updated: 'ユーザーを更新しました。',
        deleted: 'ユーザーを完全に削除しました。',
        pagination: 'ユーザー一覧のページ',
        previous: '前へ',
        next: '次へ',
        page: '{{total}}ページ中{{page}}ページ',
        confirmDeletion: '削除を確定',
    },
} satisfies typeof en;
