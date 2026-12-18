import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hasFlag, UserFlags, type HomeWidget, type Language } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { canUseWidget, getWidgetAdditionState, widgetDefinitions } from '@/utils/widgets'
import { getAppDefinition } from '@/utils/mini-apps'

const searchable = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function useWidgetCatalog(widgets: HomeWidget[]) {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();

    const [query, setQuery] = useState('');
    const [group, setGroup] = useState('all');

    const verified = !!user && hasFlag(user.flags, UserFlags.VERIFIED);
    const available = widgetDefinitions.filter((definition) => {
        return !!user && !hasFlag(user.flags, UserFlags.DISABLED) && (definition.kind === 'image' || canUseWidget(definition, user))
    });

    const owners = [...new Set(available.flatMap(({ owner }) => owner ? [owner] : []))];

    const categories = [
        { id: 'all', label: t('home.widgetCategories.all') },
        { id: 'system', label: t('widgets.system') },
        ...owners.map((id) => {
            const app = getAppDefinition(id);
            
            return {
                id,
                label: app?.name[i18n.resolvedLanguage as Language] ?? app?.name.en ?? id
            };
        }),
    ];

    const results = available.filter((def) => {
        const isGroup = group === 'all' || (group === 'system' ? !def.owner : def.owner === group);
        const isSearch = searchable(`${def.name()} ${def.description()}`).includes(searchable(query));

        return isGroup && isSearch;
    }).map((def) => ({ definition: def, ...getWidgetAdditionState(def, widgets, user) }));

    return {
        query,
        setQuery,
        group,
        setGroup,
        verified,
        categories,
        results
    };
}
