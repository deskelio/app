import type { UserPreferences } from '@deskelio/shared'

export interface User {
    id: string;
    displayName: string | null;
    avatar: string | null;
    banner: string | null;
    primaryColor: string;
    bio: string | null;
    pronouns: string | null;
    username: string;
    email: string | null;
    flags: number;
    preferences: UserPreferences;
    createdAt: Date;
    updatedAt: Date;
}
