export const usernameMinLength = 4;
export const usernameMaxLength = 30;

export const usernamePattern = '^(?!\\.)(?!.*\\.\\.)(?!.*\\.$)[a-z0-9_.]{4,30}(?![\\s\\S])';
export const usernameRegex = new RegExp(usernamePattern);

export const normalizeUsername = (username: string): string => username.toLowerCase();
