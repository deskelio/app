import { UserFlags } from '@deskelio/shared'
import { LuShieldCheck } from 'react-icons/lu'
import type { AppManifest } from '@/utils/mini-apps'

export default {
    name: {
        en: 'Admin',
        ko: '관리',
        it: 'Amministrazione',
        de: 'Verwaltung',
        ja: '管理'
    },
    Icon: LuShieldCheck,
    requiredFlags: UserFlags.ADMIN
} satisfies AppManifest;
