import { LuSlidersHorizontal } from 'react-icons/lu'
import type { AppManifest } from '@/utils/mini-apps'

export default {
    name: {
        en: 'Settings',
        fr: 'Paramètres',
        ko: '설정',
        it: 'Impostazioni',
        de: 'Einstellungen',
        ja: '設定',
    },
    Icon: LuSlidersHorizontal,
    redirects: { account: 'account' },
} satisfies AppManifest;
