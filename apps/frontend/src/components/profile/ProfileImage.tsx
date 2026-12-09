import { useEffect, useRef } from 'react'

export default function ProfileImage({ file = null, source, alt, className }: {
    file?: File | null;
    source: string | null;
    alt: string;
    className: string;
}) {
    const imageRef = useRef<HTMLImageElement>(null);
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
    }, [file, source]);
    return <img ref={imageRef} alt={alt} hidden={!file && !source} className={className} />;
}
