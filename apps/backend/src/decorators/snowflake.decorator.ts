import 'reflect-metadata'
import { PrimaryColumn } from 'typeorm'

const snowflakeColumn = Symbol('snowflake-primary-column');

export const SnowflakePrimaryColumn = (): PropertyDecorator => {
    return (target, propertyKey) => {
        PrimaryColumn({ type: 'bigint' })(target, propertyKey);
        Reflect.defineMetadata(snowflakeColumn, true, target, propertyKey);
    };
}

export const isSnowflakePrimaryColumn = (target: Function | string, propertyName: string) => {
    return typeof target === 'function' && Reflect.getMetadata(snowflakeColumn, target.prototype, propertyName) === true;
}
