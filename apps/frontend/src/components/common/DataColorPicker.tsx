import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LuCheck, LuPalette } from 'react-icons/lu'

interface HSV {
    h: number;
    s: number;
    v: number;
}

interface Props {
    id: string; label: string; value: string; onChange: (value: string) => void; disabled?: boolean;
    suggestions?: { label: string; colors: string[] }[];
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));

function fromHex(hex: string): HSV {
    const [r, g, b] = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
    const h = delta === 0 ? 0 : max === r ? 60 * (((g - b) / delta) % 6) : max === g ? 60 * ((b - r) / delta + 2) : 60 * ((r - g) / delta + 4);
    return { h: (h + 360) % 360, s: max === 0 ? 0 : delta / max, v: max };
}

function toHex({ h, s, v }: HSV) {
    const channel = (offset: number) => {
        const k = (offset + h / 60) % 6;
        return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0');
    };
    return `#${channel(5)}${channel(3)}${channel(1)}`;
}

export default function DataColorPicker({ id, label, value, onChange, disabled = false, suggestions = [] }: Props) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [selection, setSelection] = useState(() => ({ ...fromHex(value), source: value }));
    const [draft, setDraft] = useState<string | null>(null);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const hsv = selection.source === value ? selection : fromHex(value);

    useEffect(() => {
        if (!open) return;
        const outside = (event: globalThis.PointerEvent) => {
            if (event.target instanceof Node && !root.current?.contains(event.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('pointerdown', outside);
        return () => document.removeEventListener('pointerdown', outside);
    }, [open]);

    const commit = (next: HSV) => {
        if (disabled) return;
        const hex = toHex(next);
        setSelection({ ...next, source: hex });
        setDraft(null);
        onChange(hex);
    };
    const chooseHex = (hex: string) => {
        setSelection({ ...fromHex(hex), source: hex }); setDraft(null); onChange(hex);
    };
    const pick = (event: PointerEvent<HTMLDivElement>) => {
        if (disabled) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (bounds.width && bounds.height) {
            commit({ h: hsv.h, s: clamp((event.clientX - bounds.left) / bounds.width), v: 1 - clamp((event.clientY - bounds.top) / bounds.height) });
        }
    };

    return <div ref={root} className='relative w-fit max-w-full space-y-3' onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            trigger.current?.focus();
        }
    }}>
        <label id={`${id}-label`} htmlFor={id} className='block text-xs font-semibold text-theme-highlight'>{label}</label>
        <button ref={trigger} id={id} type='button' disabled={disabled} onClick={() => setOpen((previous) => !previous)}
            aria-haspopup='dialog' aria-expanded={open} aria-controls={`${id}-panel`} aria-labelledby={`${id}-label`}
            className='group relative flex h-16 w-24 cursor-pointer items-center justify-center border border-white/15 outline-none focus-visible:ring-2 focus-visible:ring-theme-accent disabled:cursor-not-allowed disabled:opacity-50'
            style={{ backgroundColor: value }}>
            <span className='flex size-8 items-center justify-center bg-black/50 text-white transition-colors group-hover:bg-black/70'><LuPalette aria-hidden size={19} /></span>
        </button>
        {open && <div id={`${id}-panel`} role='dialog' aria-labelledby={`${id}-label`}
            className='absolute left-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-3rem)] space-y-4 border border-theme-border/30 bg-theme-surface p-4 shadow-xl'>
            <div role='slider' aria-label={t('colorPicker.saturationBrightness')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsv.s * 100)}
                aria-valuetext={t('colorPicker.colorValue', { saturation: Math.round(hsv.s * 100), brightness: Math.round(hsv.v * 100) })}
                aria-disabled={disabled} tabIndex={disabled ? -1 : 0}
                onPointerDown={(event) => {
                    if (!disabled && event.button === 0) {
                        event.preventDefault();
                        event.currentTarget.setPointerCapture(event.pointerId);
                        pick(event);
                    }
                }}
                onPointerMove={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                        pick(event);
                    }
                }}
                onPointerUp={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                        event.currentTarget.releasePointerCapture(event.pointerId);
                    }
                }}
                onKeyDown={(event) => {
                    const step = event.shiftKey ? 0.1 : 0.01;
                    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
                    event.preventDefault();
                    commit({ h: hsv.h, s: clamp(hsv.s + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0)), v: clamp(hsv.v + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0)) });
                }}
                className='relative h-36 touch-none cursor-crosshair outline-none focus-visible:ring-2 focus-visible:ring-theme-accent'
                style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)`, backgroundImage: 'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)' }}>
                <span aria-hidden className='pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 border-2 border-white shadow-[0_0_0_1px_#000]'
                    style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
            </div>
            <input type='range' aria-label={t('colorPicker.hue')} min={0} max={360} step={1} value={hsv.h} disabled={disabled}
                onChange={(event) => commit({ ...hsv, h: Number(event.target.value) })}
                className='h-3 w-full cursor-pointer appearance-none outline-none focus-visible:ring-2 focus-visible:ring-theme-accent [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-transparent [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-2 [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent'
                style={{ background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)' }} />
            {suggestions.some((group) => group.colors.length > 0) && <div className='flex flex-wrap gap-3'>
                {suggestions.filter((group) => group.colors.length > 0).map((group) => <div key={group.label} role='group' aria-label={group.label} className='flex gap-2'>
                    {group.colors.map((color) => <button key={color} type='button' disabled={disabled} title={`${group.label} · ${color}`}
                        aria-label={`${group.label} · ${t('colorPicker.choose', { color })}`} aria-pressed={color === value.toLowerCase()} onClick={() => chooseHex(color)}
                        className='flex size-9 cursor-pointer items-center justify-center border border-white/15 outline-none focus-visible:ring-2 focus-visible:ring-theme-accent'
                        style={{ backgroundColor: color }}>{color === value.toLowerCase() && <LuCheck aria-hidden size={16} className='bg-black/60 text-white' />}</button>)}
                </div>)}
            </div>}
            <input type='text' aria-label={t('colorPicker.hex')} spellCheck={false} autoComplete='off' disabled={disabled} value={draft ?? value} maxLength={7}
                onChange={(event) => {
                    const next = event.target.value;
                    setDraft(next);
                    if (/^#[0-9a-f]{6}$/i.test(next)) {
                        setSelection({ ...fromHex(next), source: next.toLowerCase() });
                        onChange(next.toLowerCase());
                    }
                }} onBlur={() => setDraft(null)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        setDraft(null);
                        setOpen(false);
                        trigger.current?.focus();
                    }
                }}
                className='min-h-10 w-full border border-theme-border/30 bg-theme-deep px-3 font-mono text-sm text-theme-text outline-none focus:border-theme-accent' />
        </div>}
    </div>;
}
