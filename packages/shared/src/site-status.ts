export type AnnouncementLevel = 'info' | 'warning';

export interface SiteStatus {
    maintenance: { enabled: boolean; message: string };
    announcement: { message: string; level: AnnouncementLevel; expiresAt: string | null } | null;
    updatedAt: string | null;
}

export interface SiteStatusUpdate {
    maintenance?: SiteStatus['maintenance'];
    announcement?: SiteStatus['announcement'];
}

export const defaultSiteStatus: SiteStatus = {
    maintenance: { enabled: false, message: '' },
    announcement: null,
    updatedAt: null
};
