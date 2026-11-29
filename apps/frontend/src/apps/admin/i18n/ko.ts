import type en from './en';

export default {
    admin: {
        title: '사용자 관리',
        adminOnly: '관리자 전용',
        users: '사용자',
        statusLabel: '계정 상태',
        status: {
            all: '모든 계정',
            active: '활성',
            disabled: '비활성화됨',
        },
        disableAccount: '계정 비활성화',
        disableHelp: '비활성화된 사용자는 로그인할 수 없습니다. 기존 세션이 모두 해제됩니다.',
        selfDisableWarning: '자신의 계정을 비활성화하면 즉시 접근할 수 없게 됩니다.',
        searchLabel: '사용자 찾기',
        searchPlaceholder: '사용자 이름, 표시 이름 또는 정확한 ID…',
        search: '검색',
        refresh: '새로고침',
        noUsers: '사용자를 찾을 수 없습니다',
        results_one: '사용자 {{count}}명',
        results_other: '사용자 {{count}}명',
        editUser: '{{username}} 편집',
        displayName: '표시 이름',
        flagsTitle: '권한 / 플래그',
        flags: {
            ADMIN: '관리자',
        },
        flagValue: '플래그: {{value}}',
        member: '사용자',
        selfDemoteWarning: '관리자 권한을 해제하면 이 페이지에 즉시 접근할 수 없게 됩니다.',
        confirmDelete: '{{username}} 삭제?',
        deleteWarning:
            '계정, 할 일, 세션이 즉시 영구적으로 삭제됩니다. 이 작업은 되돌릴 수 없습니다. 자신의 계정을 삭제하면 로그아웃됩니다.',
        updated: '사용자를 업데이트했습니다.',
        deleted: '사용자를 영구적으로 삭제했습니다.',
        pagination: '사용자 페이지',
        previous: '이전',
        next: '다음',
        page: '{{total}}페이지 중 {{page}}페이지',
        confirmDeletion: '삭제 확인',
    },
} satisfies typeof en;
