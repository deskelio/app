import { LuListTodo } from 'react-icons/lu'
import type { WidgetManifest } from '@/utils/widgets'

export default {
    id: 'today',
    name: { en: 'Today’s tasks', fr: 'Tâches du jour' },
    description: { en: 'Your unfinished tasks for today, with quick completion.', fr: 'Vos tâches à faire aujourd’hui, à cocher directement depuis l’accueil.' },
    Icon: LuListTodo,
    maxInstances: 1,
    resizable: true
} satisfies WidgetManifest;
