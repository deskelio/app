import { DiscordSnowflake } from '@sapphire/snowflake'
import { config } from '../config'

export const generateSnowflakeId = () => {
    return DiscordSnowflake.generate({
        workerId: BigInt(config.SNOWFLAKE_WORKER_ID),
        processId: BigInt(config.SNOWFLAKE_PROCESS_ID)
    }).toString();
}
