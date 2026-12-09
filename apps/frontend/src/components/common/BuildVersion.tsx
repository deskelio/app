export default function BuildVersion() {
    return (
        <p className='select-none text-center font-mono text-2xs leading-4 text-theme-muted [-webkit-touch-callout:none]'>
            {__BUILD_VERSION__} ({__BUILD_NUMBER__})
        </p>
    );
}
