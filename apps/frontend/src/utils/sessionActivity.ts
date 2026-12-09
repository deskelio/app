export const formatSessionActivity = (date: string | null | undefined, language: string, now: number) => {
    if (!date) {
        return null;
    }
    const timestamp = Date.parse(date);
    if (!Number.isFinite(timestamp)) {
        return null;
    }

    const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
    const formatter = new Intl.RelativeTimeFormat(language, { numeric: 'always' });
    if (seconds < 60) {
        return formatter.format(-seconds, 'second');
    }

    if (seconds < 3600) {
        return formatter.format(-Math.floor(seconds / 60), 'minute');
    }

    if (seconds < 86400) {
        return formatter.format(-Math.floor(seconds / 3600), 'hour');
    }
    return formatter.format(-Math.floor(seconds / 86400), 'day');
};
