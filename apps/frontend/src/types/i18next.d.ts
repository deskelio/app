import 'i18next';
import type en from '../i18n/langs/en.json';
import type todos from '../apps/todos/i18n/en.json';
import type settings from '../apps/settings/i18n/en.json';
import type admin from '../apps/admin/i18n/en.json';
import type rythm from '../apps/rythm/i18n/en.json';

declare module 'i18next' {
    interface CustomTypeOptions {
        defaultNS: 'translation';
        resources: {
            translation: typeof en;
            todos: typeof todos;
            settings: typeof settings;
            admin: typeof admin;
            rythm: typeof rythm;
        };
    }
}
