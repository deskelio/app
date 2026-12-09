export const UserFlags = {
    ADMIN: 1 << 0,
    VERIFIED: 1 << 1,
    DISABLED: 1 << 2
} as const;

export function hasFlag(flags: number, flag: number) {
    return (flags & flag) === flag;
}
