import test from 'node:test';
import assert from 'node:assert/strict';
import { flatten, unflatten, validate, translateProtected } from './generate-translations.mjs';

test('nested JSON survives flatten/unflatten, including plural keys', () => {
    const source = { common: { save: 'Save', retry_one: '{{count}} attempt', retry_other: '{{count}} attempts' } };
    assert.deepEqual(unflatten(flatten(source)), source);
    assert.throws(() => flatten({ bad: [] }), /Invalid translation/);
});

test('variables, markup, whitespace and punctuation never enter the model', async () => {
    const seen = [];
    const output = await translateProtected('Hello {{name}}! <b>Save</b> {{count}} s', async (text) => {
        seen.push(text);
        return { Hello: 'Bonjour', Save: 'Enregistrer', s: 's' }[text];
    });
    assert.equal(output, 'Bonjour {{name}}! <b>Enregistrer</b> {{count}} s');
    assert.deepEqual(seen, ['Hello', 'Save', 's']);
});

test('empty, missing or modified placeholders are rejected', () => {
    assert.throws(() => validate('Hello', ''), /Empty/);
    assert.throws(() => validate('{{name}}', '{{nom}}'), /Modified/);
    assert.throws(() => validate('<b>Hello</b>', 'Bonjour'), /Modified/);
});

test('a repeated variable and Unicode remain intact', async () => {
    assert.equal(await translateProtected('{{value}} × {{value}} …', () => assert.fail('No text to translate')), '{{value}} × {{value}} …');
});
