import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LuRotateCcw } from 'react-icons/lu'
import type { ImageCrop } from '@deskelio/shared'
import Dialog from '@/components/Dialog'
import Button from '@/components/common/Button'
import ProfileImage from '@/components/profile/ProfileImage'
import { clampCropPosition, getImageCrop } from '@/utils/image-crop'

export default function ProfileImageEditor({ kind, file, onApply, onClose }: {
    kind: 'avatar' | 'banner';
    file: File;
    onApply: (crop: ImageCrop) => void;
    onClose: () => void;
}) {
    const { t } = useTranslation('settings', { keyPrefix: 'profile' });
    const { t: commonT } = useTranslation();
    const [size, setSize] = useState<{ width: number; height: number } | null>(null);
    const [error, setError] = useState(false);
    const [zoom, setZoom] = useState(1);
    const [position, setPosition] = useState({ x: 50, y: 50 });
    const drag = useRef<{ id: number; x: number; y: number; startX: number; startY: number; scaleX: number; scaleY: number } | null>(null);
    const aspect = kind === 'avatar' ? 1 : 2.5;
    const crop = size ? getImageCrop(size.width, size.height, aspect, zoom, position.x, position.y) : null;
    useEffect(() => {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => setSize({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = () => setError(true);
        image.src = url;
        return () => {
            image.onload = null;
            image.onerror = null;
            URL.revokeObjectURL(url);
        };
    }, [file]);
    const reset = () => { setZoom(1); setPosition({ x: 50, y: 50 }); };

    return <Dialog title={t(kind === 'avatar' ? 'editAvatar' : 'editBanner')} onClose={onClose} isPending={false}>
        <div className='flex flex-col gap-5 p-4 sm:p-5'>
            <div role='group' aria-label={t('repositionImage')} tabIndex={0}
                className={`relative mx-auto w-full touch-none select-none overflow-hidden border border-theme-border/30 bg-black/30 outline-none focus-visible:ring-2 focus-visible:ring-theme-accent ${kind === 'avatar' ? 'max-w-80' : ''}`}
                style={{ aspectRatio: aspect }}
                onPointerDown={(event) => {
                    if (!crop || !event.isPrimary || event.button !== 0) return;
                    event.preventDefault();
                    event.currentTarget.focus({ preventScroll: true });
                    const bounds = event.currentTarget.getBoundingClientRect();
                    drag.current = {
                        id: event.pointerId, x: event.clientX, y: event.clientY,
                        startX: position.x, startY: position.y,
                        scaleX: crop.width < 1 ? 100 * crop.width / (bounds.width * (1 - crop.width)) : 0,
                        scaleY: crop.height < 1 ? 100 * crop.height / (bounds.height * (1 - crop.height)) : 0
                    };
                    event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                    const current = drag.current;
                    if (!current || current.id !== event.pointerId) return;
                    setPosition({
                        x: clampCropPosition(current.startX - (event.clientX - current.x) * current.scaleX),
                        y: clampCropPosition(current.startY - (event.clientY - current.y) * current.scaleY)
                    });
                }}
                onPointerUp={() => { drag.current = null; }}
                onPointerCancel={() => { drag.current = null; }}
                onLostPointerCapture={() => { drag.current = null; }}
                onKeyDown={(event) => {
                    const delta = event.shiftKey ? 10 : 2;
                    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
                    event.preventDefault();
                    setPosition((current) => ({
                        x: clampCropPosition(current.x + (event.key === 'ArrowLeft' ? -delta : event.key === 'ArrowRight' ? delta : 0)),
                        y: clampCropPosition(current.y + (event.key === 'ArrowUp' ? -delta : event.key === 'ArrowDown' ? delta : 0))
                    }));
                }}>
                {crop && <ProfileImage file={file} source={null} alt={t(kind)} crop={crop} className='size-full cursor-grab active:cursor-grabbing' />}
                <div aria-hidden className='pointer-events-none absolute inset-0'>
                    <span className='absolute inset-y-0 left-1/3 border-l border-white/20' />
                    <span className='absolute inset-y-0 left-2/3 border-l border-white/20' />
                    <span className='absolute inset-x-0 top-1/3 border-t border-white/20' />
                    <span className='absolute inset-x-0 top-2/3 border-t border-white/20' />
                </div>
            </div>
            {error && <p role='alert' className='text-xs text-red-400'>{t('imageLoadError')}</p>}
            <label className='flex items-center gap-4 text-xs text-theme-muted'>
                <span>{t('zoom')}</span>
                <input type='range' min={1} max={4} step={0.01} value={zoom} disabled={!crop} onChange={(event) => setZoom(Number(event.target.value))} className='min-w-0 flex-1 accent-theme-accent' />
                <span className='w-10 text-right tabular-nums'>{zoom.toFixed(1)}×</span>
            </label>
            <div className='flex items-center justify-between gap-3'>
                <Button type='button' onClick={reset} disabled={!crop} aria-label={t('resetCrop')} title={t('resetCrop')}
                    className='size-10 w-10 border border-theme-border/30 bg-transparent p-0'><LuRotateCcw aria-hidden size={16} /></Button>
                <div className='flex gap-2'>
                    <Button type='button' onClick={onClose} className='min-h-10 w-auto border border-theme-border/30 px-3 py-2 text-xs'>{commonT('common.cancel')}</Button>
                    <Button type='button' disabled={!crop} onClick={() => { if (crop) onApply(crop); }} className='min-h-10 w-auto border border-theme-accent/40 bg-theme-accent/10 px-3 py-2 text-xs text-theme-highlight'>{t('applyCrop')}</Button>
                </div>
            </div>
        </div>
    </Dialog>;
}
