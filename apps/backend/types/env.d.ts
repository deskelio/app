declare global {
    namespace NodeJS {
        interface ProcessEnv {
            NODE_ENV?: string;
            PORT?: string;
            JWT_SECRET?: string;
            WEB_ORIGINS?: string;
            TRUST_PROXY?: string;
            DB_HOST?: string;
            DB_PORT?: string;
            DB_USERNAME?: string;
            DB_PASSWORD?: string;
            DB_DATABASE?: string;
            DB_AUTO_SYNC?: string;
        }
    }
}

export {};
