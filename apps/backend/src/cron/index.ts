import { ExpiredSessionsCron } from './expired-sessions'
import { InactiveAccountsCron } from './inactive-accounts'

export const startCrons = () => {
    ExpiredSessionsCron.start();
    InactiveAccountsCron.start();
};

export const stopCrons = () => {
    ExpiredSessionsCron.stop();
    InactiveAccountsCron.stop();
};