import { LuCheck } from 'react-icons/lu';
import type { AppManifest } from '@/utils/mini-apps';

export default {
    name: { en: 'Todos', fr: 'Tâches', ko: '할 일', it: 'Attività', de: 'Aufgaben', ja: 'タスク' },
    Icon: LuCheck,
} satisfies AppManifest;
