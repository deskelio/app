import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import todos from '../src/apps/todos/i18n/en';
import translation from '../src/i18n/en';

await i18n.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    defaultNS: 'translation',
    resources: { en: { todos, translation } },
    interpolation: { escapeValue: false }
});

afterEach(cleanup);
