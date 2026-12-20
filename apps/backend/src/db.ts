import 'reflect-metadata'
import { config } from './config'

import { DataSource } from 'typeorm'
import { fileURLToPath } from 'url'

const isDev = config.NODE_ENV === 'DEV';
const extension = import.meta.url.endsWith('.ts') ? 'ts' : 'js';

const modulePattern = (directory: string, name: string) => {
    return fileURLToPath(new URL(`./${directory}/${name}.${extension}`, import.meta.url)).replaceAll('\\', '/');
}

export const AppDataSource = new DataSource({
    type: 'postgres',
    host: config.DB_HOST,
    port: config.DB_PORT,
    username: config.DB_USERNAME,
    password: config.DB_PASSWORD,
    database: config.DB_DATABASE,
    synchronize: isDev && config.DB_AUTO_SYNC,
    entities: [modulePattern('entities', '*.entity')],
    subscribers: [modulePattern('subscribers', '*.subscriber')],
    migrations: [modulePattern('migrations', '*')]
});
