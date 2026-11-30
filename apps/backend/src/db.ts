import 'reflect-metadata'
import 'dotenv/config'
import { DataSource } from 'typeorm'
import { fileURLToPath } from 'node:url'

const isDev = process.env.NODE_ENV === 'DEV'
const extension = import.meta.url.endsWith('.ts') ? 'ts' : 'js'
const modulePattern = (directory: string, name: string) =>
    fileURLToPath(new URL(`./${directory}/${name}.${extension}`, import.meta.url)).replaceAll('\\', '/')

export const AppDataSource = new DataSource({
    type: 'postgres',
    host: process.env['DB_HOST'] ?? 'localhost',
    port: Number(process.env['DB_PORT'] ?? 5432),
    username: process.env['DB_USERNAME'],
    password: process.env['DB_PASSWORD'],
    database: process.env['DB_DATABASE'],
    synchronize: isDev && ['true', '1'].includes(process.env.DB_AUTO_SYNC ?? ''),
    entities: [modulePattern('entities', '*.entity')],
    migrations: [modulePattern('migrations', '*')]
});
