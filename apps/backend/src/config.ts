import 'dotenv/config'
import { isIP } from 'net'
import z from 'zod'

const port = z.coerce.number().int().min(1).max(65535);

const booleanFlag = z
    .enum(['', 'true', 'false', '1', '0'])
    .default('false')
    .transform((value) => value === 'true' || value === '1');

const list = (value: string) => [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];

const validOrigin = (value: string) => {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
    } catch {
        return false;
    }
};

const validProxy = (value: string) => {
    if (['loopback', 'linklocal', 'uniquelocal'].includes(value)) {
        return true;
    }

    const [address, prefix, ...extra] = value.split('/');
    const version = isIP(address);
    if (!version || extra.length) {
        return false;
    }
    
    return prefix === undefined || /^\d+$/.test(prefix) && Number(prefix) <= (version === 4 ? 32 : 128);
};

const configSchema = z.object({
    NODE_ENV: z.enum(['DEV', 'development', 'production', 'test']).default('production'),
    PORT: port.default(3000),
    GATEWAY_MAX_SESSIONS: z.coerce.number().int().min(1).max(100000).default(4096),
    SNOWFLAKE_WORKER_ID: z.coerce.number().int().min(0).max(31).default(0),
    SNOWFLAKE_PROCESS_ID: z.coerce.number().int().min(0).max(31).default(0),
    JWT_SECRET: z.string().min(32).refine((value) => value.trim().length >= 32),
    WEB_ORIGINS: z.string().optional(),
    TRUST_PROXY: z.string().default('').transform(list).refine((values) => values.every(validProxy)),
    DB_HOST: z.string().trim().min(1).default('localhost'),
    DB_PORT: port.default(5432),
    DB_USERNAME: z.string().trim().min(1),
    DB_PASSWORD: z.string().min(1),
    DB_DATABASE: z.string().trim().min(1),
    MAIL_TYPE: z.preprocess(
        (value) => value === '' ? undefined : value,
        z.enum(['SMTP', 'LOG']).default('LOG')
    ),
    APP_URL: z.string().refine(validOrigin),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: port.default(587),
    SMTP_SECURE: booleanFlag,
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_FROM: z.string().optional(),
    MAINTENANCE_FILE: z.string().trim().min(1).optional(),
    DB_AUTO_SYNC: booleanFlag
}).transform((value) => ({
    ...value,
    WEB_ORIGINS: list(value.WEB_ORIGINS ?? (value.NODE_ENV === 'DEV'
        ? 'http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173'
        : ''))
})).superRefine((value, context) => {
    if (!value.WEB_ORIGINS.every(validOrigin)) {
        context.addIssue({
            code: 'custom',
            path: ['WEB_ORIGINS'],
            message: 'Expected exact HTTP(S) origins without paths or trailing slashes'
        });
    }

    if (value.MAIL_TYPE === 'SMTP') {
        for (const field of ['SMTP_HOST', 'SMTP_FROM'] as const) {
            if (!value[field]?.trim()) {
                context.addIssue({
                    code: 'custom',
                    path: [field],
                    message: 'Required when MAIL_TYPE=SMTP'
                });
            }
        }
    }

    if (value.DB_AUTO_SYNC && value.NODE_ENV !== 'DEV') {
        context.addIssue({
            code: 'custom',
            path: ['DB_AUTO_SYNC'],
            message: 'Schema synchronization is only allowed with NODE_ENV=DEV'
        });
    }
});

export const parseConfig = (environment: NodeJS.ProcessEnv) => {
    const result = configSchema.safeParse(environment);

    if (!result.success) {
        const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
        throw new Error(`Invalid backend configuration: ${fields.join(', ')}`);
    }

    return result.data;
};

export const config = parseConfig(process.env);
