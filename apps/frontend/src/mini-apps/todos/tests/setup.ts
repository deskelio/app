import '@testing-library/jest-dom/vitest'
import i18n from 'i18next'
import todos from '../i18n/en.json'

i18n.addResourceBundle('en', 'todos', todos, true, true);
