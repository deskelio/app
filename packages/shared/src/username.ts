export const usernameMinLength = 2;
export const usernameMaxLength = 22;

export const usernamePattern = `^(?!\\.)(?!.*\\.\\.)(?!.*\\.$)[a-z0-9_.]{${usernameMinLength},${usernameMaxLength}}(?![\\s\\S])`;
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
