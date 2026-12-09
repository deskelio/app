import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { isHomeWidget, type HomeGridField, type HomeGridLayout, type HomeTileId, type UserPreferences } from '@deskelio/shared'
import { UserAPI } from '@/api/UserAPI'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'

export function useHomeGridPersistence({ settings, field, ids, setDraft }: {
    settings: UserPreferences;
    field: HomeGridField;
    ids: HomeTileId[];
    setDraft: Dispatch<SetStateAction<HomeGridLayout | null>>;
}) {
    const saving = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const [savedOverride, setSavedOverride] = useState<{ before: HomeGridLayout | null; value: HomeGridLayout } | null>(null);
    const saved = savedOverride?.before === settings[field] ? savedOverride.value : settings[field];

    const persist = async (patch: Partial<UserPreferences>, optimisticLayout?: HomeGridLayout) => {
        if (saving.current) {
            return false;
        }
        saving.current = true;
        setPending(true);
        setError(null);
        setSavedFeedback(false);
        if (optimisticLayout) {
            setDraft(optimisticLayout);
        }
        try {
            const { data } = await UserAPI.updatePreferences(patch);
            if (data[field]) {
                setSavedOverride({ before: settings[field], value: data[field] });
            }
            setSavedFeedback(true);
            return true;
        } catch (failure) {
            setError(translateError(getApiErrorCode(failure)));
            return false;
        } finally {
            saving.current = false;
            setPending(false);
            if (optimisticLayout) {
                setDraft(null);
            }
        }
    };

    const withHiddenTiles = (next: HomeGridLayout): HomeGridLayout => [
        ...next,
        ...(saved ?? []).filter(({ id }) => !ids.includes(id) && !isHomeWidget(id)),
    ];
    const save = (next: HomeGridLayout) => persist({ [field]: withHiddenTiles(next) }, next);

    return { saving, pending, error, setError, savedFeedback, setSavedFeedback, saved, persist, save, withHiddenTiles };
}
