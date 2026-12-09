export default function BuildVersion() {
    return (
        <p className='text-center font-mono text-2xs leading-4 text-theme-muted'>
            {__BUILD_VERSION__} ({__BUILD_NUMBER__})
        </p>
    );
}
