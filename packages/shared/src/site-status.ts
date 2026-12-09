export type AnnouncementLevel = 'info' | 'warning';

export interface SiteStatus {
    maintenance: { enabled: boolean; message: string };
    updatedAt: string | null;
}

export interface SiteStatusUpdate {
    maintenance: SiteStatus['maintenance'];
}

export const defaultSiteStatus: SiteStatus = {
    maintenance: { enabled: false, message: '' },
    updatedAt: null
};
