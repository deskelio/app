import { lazy, type ComponentType } from 'react'
import { LuClock3, LuCloudSun, LuImage } from 'react-icons/lu'
import type { IconType } from 'react-icons'
import { hasFlag, UserFlags, getHomeWidgetKind, getHomeWidgetCountLimit, type HomeGridField, type HomeGridLayout, homeWidgetsLimit, type HomeWidget, type HomeWidgetId, type HomeWidgetKind, type Language } from '@deskelio/shared'
import i18n from '@/i18n'
import { getAppDefinition, canAccessApp } from './mini-apps'

export interface WidgetAddition {
    widget: HomeWidget;
    field: HomeGridField;
    layout: HomeGridLayout;
}

export interface WidgetDropPoint {
    x: number;
    y: number;
}

export interface WidgetViewProps {
    widget: HomeWidget;
    compact: boolean;
    editing: boolean;
    preview?: boolean;
}

export interface WidgetManifest {
    id: string;
    name: { en: string } & Partial<Record<Language, string>>;
    description: { en: string } & Partial<Record<Language, string>>;
    Icon: IconType;
    maxInstances?: 1;
    resizable?: boolean;
}

export interface WidgetDefinition {
    kind: HomeWidgetKind;
    owner?: string;
    Icon: IconType;
    name: () => string;
    description: () => string;
    limit: number;
    capabilities: { configurable: boolean; resizable: boolean };
    Component?: ComponentType<WidgetViewProps>;
}

const localized = (text: WidgetManifest['name']) => text[i18n.resolvedLanguage as Language] ?? text.en;
const builtins: WidgetDefinition[] = [
    { kind: 'clock', capabilities: { configurable: true, resizable: true }, Icon: LuClock3, name: () => i18n.t('home.clock'), description: () => i18n.t('home.widgetDescriptions.clock'), limit: getHomeWidgetCountLimit('clock') },
    { kind: 'weather', capabilities: { configurable: true, resizable: true }, Icon: LuCloudSun, name: () => i18n.t('home.weather'), description: () => i18n.t('home.widgetDescriptions.weather'), limit: getHomeWidgetCountLimit('weather') },
    { kind: 'image', capabilities: { configurable: true, resizable: true }, Icon: LuImage, name: () => i18n.t('home.image'), description: () => i18n.t('home.widgetDescriptions.image'), limit: getHomeWidgetCountLimit('image') }
];

const manifests = import.meta.glob<WidgetManifest>('../mini-apps/*/widgets/*/manifest.ts', { eager: true, import: 'default' });
const entries = import.meta.glob<{ default: ComponentType<WidgetViewProps> }>('../mini-apps/*/widgets/*/entry.tsx');
const extensions: WidgetDefinition[] = Object.entries(manifests).map(([file, manifest]) => {
    const owner = file.split('/')[2];
    const entry = entries[file.replace('manifest.ts', 'entry.tsx')];
    const kind = getHomeWidgetKind(`${owner}.${manifest.id}`);
    if (!entry || !kind || !getAppDefinition(owner) || !/^[a-z][a-z0-9-]{0,47}$/.test(manifest.id)) {
        throw new Error(`Invalid widget declaration: ${file}`);
    }
    return { kind, owner, capabilities: { configurable: false, resizable: manifest.resizable ?? true }, Icon: manifest.Icon, name: () => localized(manifest.name),
        description: () => localized(manifest.description), limit: getHomeWidgetCountLimit(kind), Component: lazy(entry) };
});

export const widgetDefinitions = [...builtins, ...extensions];
if (new Set(widgetDefinitions.map(({ kind }) => kind)).size !== widgetDefinitions.length) {
    throw new Error('Duplicate widget kind');
}
export const getWidgetDefinition = (kind: HomeWidgetKind | null) => widgetDefinitions.find((widget) => widget.kind === kind);
export const canUseWidget = (definition: WidgetDefinition, user: { flags: number } | null) => {
    if (!user || hasFlag(user.flags, UserFlags.DISABLED)) {
        return false;
    }

    if (definition.kind === 'image' && !hasFlag(user.flags, UserFlags.VERIFIED)) {
        return false;
    }

    if (!definition.owner) {
        return true;
    }
    const app = getAppDefinition(definition.owner);
    return !!app && canAccessApp(app, user);
};
export function getWidgetAdditionState(definition: WidgetDefinition, widgets: HomeWidget[], user: { flags: number } | null) {
    const count = widgets.filter(({ id }) => getHomeWidgetKind(id) === definition.kind).length;
    const locked = definition.kind === 'image' && (!user || !hasFlag(user.flags, UserFlags.VERIFIED));
    const limitReached = count >= definition.limit || widgets.length >= homeWidgetsLimit;
    return { count, locked, limitReached, disabled: limitReached || !canUseWidget(definition, user) };
}

export const newWidgetId = (kind: HomeWidgetKind): HomeWidgetId => {
    if (crypto.randomUUID) {
        return `${kind}:${crypto.randomUUID()}`;
    }
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${kind}:${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};
export const widgetDragType = 'application/x-deskelio-widget';
