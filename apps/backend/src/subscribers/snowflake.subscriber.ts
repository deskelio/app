import { EventSubscriber, type EntitySubscriberInterface, type InsertEvent, type ObjectLiteral } from 'typeorm'
import { isSnowflakePrimaryColumn } from '../decorators/snowflake.decorator'
import { generateSnowflakeId } from '../utils/snowflake'

@EventSubscriber()
export class SnowflakeSubscriber implements EntitySubscriberInterface {
    beforeInsert(event: InsertEvent<ObjectLiteral>): void {
        if (!event.entity) return;

        for (const column of event.metadata.primaryColumns) {
            if (isSnowflakePrimaryColumn(column.target, column.propertyName) && column.getEntityValue(event.entity) == null) {
                column.setEntityValue(event.entity, generateSnowflakeId());
            }
        }
    }
}
