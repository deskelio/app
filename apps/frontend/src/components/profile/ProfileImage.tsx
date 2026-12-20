import { useEffect, useRef } from 'react'
import type { ImageCrop } from '@deskelio/shared'
import { cn } from '@/utils/cn'

export default function ProfileImage({ file = null, source, alt, className, crop }: {
    file?: File | null;
    source: string | null;
    alt: string;
    className: string;
    crop?: ImageCrop;
}) {
    const imageRef = useRef<HTMLImageElement>(null);
    const cropped = !!crop;
    useEffect(() => {
        const image = imageRef.current;
        if (!image) return;
        const objectUrl = file ? URL.createObjectURL(file) : null;
        const url = objectUrl ?? source;
        if (url) {
            image.src = url;
        }
        else {
            image.removeAttribute('src');
        }
        return () => {
            image.removeAttribute('src');
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [file, source, cropped]);
    if (crop) return <span className={cn('relative block overflow-hidden', className)}>
        <img ref={imageRef} alt={alt} draggable={false} className='absolute max-w-none select-none' style={{
            width: `${100 / crop.width}%`, height: `${100 / crop.height}%`,
            left: `${-100 * crop.x / crop.width}%`, top: `${-100 * crop.y / crop.height}%`
        }} />
    </span>;
    return <img ref={imageRef} alt={alt} hidden={!file && !source} className={className} />;
}
