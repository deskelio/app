export const getApiErrorCode = (error: unknown) => {
    const failure = error as {
        status?: number;
        code?: string;
        errors?: Record<string, string>;
    } | null;

    if (failure?.status === 429) {
        return 'TOO_MANY_REQUESTS';
    }

    return failure?.code ?? Object.values(failure?.errors ?? {})[0] ?? 'SERVER_ERROR';
}
