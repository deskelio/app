import { BuildVersion as UIBuildVersion } from '@deskelio/ui'

export default function BuildVersion() {
    return <UIBuildVersion version={__BUILD_VERSION__} build={__BUILD_NUMBER__} />;
}
