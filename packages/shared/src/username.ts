export const usernameMinLength = 4;
export const usernameMaxLength = 30;

export const usernamePattern = '^(?!\\.)(?!.*\\.\\.)(?!.*\\.$)[a-z0-9_.]{4,30}(?![\\s\\S])';
export const usernameRegex = new RegExp(usernamePattern);

export const normalizeUsername = (username: string): string => username.toLowerCase();

const reservedUsernameTerms = [
    'admin',
    'administrator',
    'administrateur',
    'staff',
    'support',
    'help',
    'helpdesk',
    'moderator',
    'moderation',
    'moderateur',
    'system',
    'root',
    'official',
    'officiel',
    'deskelio',
    'team',
    'equipe',
    'owner',
    'founder',
    'fondateur',
    'developer',
    'developpeur',
    'webmaster',
    'superuser',
    'security',
    'securite',
    'assistance',
    'test',
    'testing',
    'demo',
    'null',
    'undefined'
];

export const isReservedUsername = (username: string): boolean => {
    const normalized = normalizeUsername(username).replace(/[_.]/g, '');
    return reservedUsernameTerms.some((term) => normalized.includes(term));
};
