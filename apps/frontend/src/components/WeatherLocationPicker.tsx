import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LuSearch, LuMapPin } from 'react-icons/lu'
import type { WeatherLocation } from '@deskelio/shared'
import TextInput from '@/components/common/TextInput'
import Button from '@/components/common/Button'
import { searchWeatherLocations } from '@/utils/weather'

interface WeatherLocationPicker {
    value: WeatherLocation | null;
    onChange: (location: WeatherLocation | null) => void;
    disabled: boolean;
}

const WeatherLocationPicker = ({ value, onChange, disabled }: WeatherLocationPicker) => {
    const { t, i18n } = useTranslation();
    const inputId = useId();
    const [query, setQuery] = useState(value?.name ?? '');
    const [results, setResults] = useState<WeatherLocation[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);
    const [searched, setSearched] = useState(false);
    const [retry, setRetry] = useState(0);

    const handleQueryChange = (nextQuery: string) => {
        setQuery(nextQuery);
        setResults([]);
        setError(false);
        setSearched(false);
    };

    useEffect(() => {
        if (disabled || query.trim().length < 2 || query === value?.name) return;
        const controller = new AbortController();

        const timer = setTimeout(async () => {
            setLoading(true);

            try {
                const places = await searchWeatherLocations(query.trim(), i18n.resolvedLanguage || 'en', controller.signal);
                if (!controller.signal.aborted) {
                    setResults(places);
                    setSearched(true);
                }
            } catch {
                if (!controller.signal.aborted) {
                    setError(true);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 350);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query, disabled, i18n.resolvedLanguage, value?.name, retry]);

    return <div className='flex flex-col gap-3'>
        {value && (
            <div className='flex items-start gap-2 border border-theme-accent/30 bg-theme-accent/5 p-3'>
                <LuMapPin aria-hidden size={16} className='shrink-0 text-theme-highlight' />
                <p className='min-w-0 wrap-break-words text-xs text-theme-highlight'>{t('weather.selectedCity', { name: value.name })}</p>
            </div>
        )}

        <p className='text-xs text-theme-muted'>{t('weather.changeCityHelp')}</p>
        <TextInput
            id={inputId}
            label={t('weather.city')}
            value={query}
            autoComplete='off'
            maxLength={100}
            placeholder={t('weather.cityPlaceholder')}
            disabled={disabled}
            onChange={(event) => handleQueryChange(event.target.value)}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    setRetry((previous) => previous + 1);
                }
            }}
        />

        <Button
            type='button'
            className='w-auto self-start border border-theme-border/40 text-xs'
            disabled={disabled || loading || query.trim().length < 2 || query === value?.name}
            onClick={() => setRetry((previous) => previous + 1)}
        >
            <LuSearch aria-hidden size={14} />{t(loading ? 'common.loading' : 'weather.search')}
        </Button>

        {results.length > 0 && (
            <ul aria-label={t('weather.cityResults')} className='max-h-60 space-y-2 overflow-y-auto'>
                {results.map((place) => <li key={`${place.latitude},${place.longitude}`}>
                    <button type='button' disabled={disabled}
                        className='min-h-12 w-full cursor-pointer border border-theme-border/30 p-3 text-left text-sm text-theme-text hover:border-theme-accent focus-visible:outline-2 focus-visible:outline-theme-accent'
                        onClick={() => {
                            onChange(place);
                            setQuery(place.name);
                            setResults([]);
                            setSearched(false);
                        }}>
                        {place.name}
                    </button>
                </li>)}
            </ul>
        )}

        {searched && results.length === 0 && (
            <p role='status' className='text-xs text-theme-muted'>{t('weather.noResults')}</p>
        )}

        {error && (
            <p role='alert' className='text-xs text-red-400'>{t('weather.searchFailed')}</p>
        )}
    </div>;
};

export default WeatherLocationPicker;
