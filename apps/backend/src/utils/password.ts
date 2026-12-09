import * as bcrypt from 'bcrypt'

export const BCRYPT_COST = 12;
export const BCRYPT_MAX_BYTES = 72;

export const hashPassword = async (password: string) => {
    if (Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_BYTES) {
        throw new RangeError("Password exceeds bcrypt's 72-byte limit");
    }

    return bcrypt.hash(password, BCRYPT_COST);
}

export const verifyPassword = async (hash: string, password: string) => {
    try {
        if (!/^\$2[ab]\$/.test(hash) || Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_BYTES) {
            return false;
        }

        return await bcrypt.compare(password, hash);
    } catch {
        return false;
    }
}
