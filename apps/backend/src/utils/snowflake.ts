import { Snowflake } from '@sapphire/snowflake'
import { config } from '../config'

const epoch = new Date('2026-11-03T17:00:00.000Z');
const snowflake = new Snowflake(epoch);

export const generateSnowflakeId = () => {
    return snowflake.generate({
        workerId: BigInt(config.SNOWFLAKE_WORKER_ID),
        processId: BigInt(config.SNOWFLAKE_PROCESS_ID)
    }).toString();
}
