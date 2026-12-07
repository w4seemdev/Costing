import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glossary } from '../demo/src/content/glossary';
import { pageReadingNotes, searchGlossary, walkthrough } from '../demo/src/content/guide';
import { states } from '../demo/src/content/states';
import { actionBlockCopy, catalogActionCopy, reportStatusCopy, reversalStatusCopy, varianceSignCopy } from '../demo/src/content/status';
import { validationCopy } from '../demo/src/content/validation';
import { costTerms } from '../demo/src/costLabels';

const forbiddenText = /\b(?:undefined|NaN|Infinity|TODO)\b| {2}|\p{Script=Arabic}/iu;
const nonAmericanSpelling = /\b(?:favourable|unfavourable|labour|analysed|metre|metres)\b/i;

function expectPlainEnglish(text: string) {
  expect(text).toBe(text.trim());
  expect(text).not.toBe('');
  expect(text).not.toMatch(forbiddenText);
  expect(text).not.toMatch(nonAmericanSpelling);
}

function expectNumberFreeSentence(text: string) {
  expectPlainEnglish(text);
  expect(text).toMatch(/^[A-Z]/);
  expect(text).toMatch(/\.$/);
  expect(text).not.toMatch(/[0-9]/);
}

describe('Plain English demo copy', () => {
  it('defines every required term with a unit and a calculation in words', () => {
    const required = [
      'standardCost', 'actualCost', 'variance', 'favorable', 'unfavorable', 'usageVariance', 'mixVariance',
      'yieldVariance', 'priceVariance', 'conversionCost', 'margin', 'recipe', 'mix', 'faceLayer', 'backLayer',
      'yield', 'waste', 'plate', 'shiftCost', 'overhead', 'cementRate', 'scrap', 'downtime', 'sar',
    ];
    expect(Object.keys(glossary)).toEqual(expect.arrayContaining(required));
    for (const { label, definition, calculation, unit } of Object.values(glossary)) {
      expectPlainEnglish(label);
      expect(label).toMatch(/^[A-Z]/);
      expectPlainEnglish(unit);
      expectNumberFreeSentence(definition);
      expectNumberFreeSentence(calculation);
    }
    expect(glossary.sar.label).toBe('Saudi riyal (SAR)');
  });

  it('provides a plain-language explanation, next action, and field for every engine issue', () => {
    const engine = readFileSync(new URL('../src/engine/validateReport.ts', import.meta.url), 'utf8');
    const issueRules = engine.match(/const rules\s*=\s*\{([\s\S]+?)\}\s*as const;/)?.[1] ?? '';
    const engineCodes = Array.from(issueRules.matchAll(/^\s*([A-Z_]+):/gm), ([, code]) => code);
    expect(engineCodes.length).toBeGreaterThan(0);
    expect(Object.keys(validationCopy).sort()).toEqual(engineCodes.sort());
    for (const { title, problem, fix, field } of Object.values(validationCopy)) {
      expectPlainEnglish(title);
      expect(title).toMatch(/^[A-Z]/);
      expect(title).not.toMatch(/[0-9]/);
      expectNumberFreeSentence(problem);
      expectNumberFreeSentence(fix);
      expect(field).toMatch(/^[a-z]\w*(?:\[\]\.[a-z]\w*)?$/);
    }
  });

  it('explains report states, disabled actions, and recovery in plain English', () => {
    for (const text of [...Object.values(reportStatusCopy), ...Object.values(actionBlockCopy), ...Object.values(catalogActionCopy), reversalStatusCopy, varianceSignCopy]) {
      expectNumberFreeSentence(text);
    }
    for (const { title, description } of Object.values(states)) {
      expectPlainEnglish(title);
      expect(title).toMatch(/^[A-Z]/);
      expectNumberFreeSentence(description);
    }
    expect(varianceSignCopy).toMatch(/positive.*above standard \(unfavorable\)/);
    expect(varianceSignCopy).toMatch(/negative.*below standard \(favorable\)/);
  });

  it('follows navigation order and searches glossary copy literally', () => {
    expect(walkthrough.map(({ title }) => title)).toEqual(['Dashboard', 'Standard Costs', 'Product Card', 'Daily Report', 'Guide']);
    for (const notes of Object.values(pageReadingNotes)) {
      expect(notes.length).toBeGreaterThanOrEqual(3);
      expect(notes.length).toBeLessThanOrEqual(5);
      for (const note of notes) expectNumberFreeSentence(note);
    }
    expect(searchGlossary('  sAuDi RiYaL  ').map(([key]) => key)).toContain('sar');
    expect(searchGlossary('[')).toEqual([]);
    expect(searchGlossary('')).toHaveLength(Object.keys(glossary).length);
  });

  it('defines the literal glossary references used by the UI and the mapped cost terms', () => {
    const source = new URL('../demo/src/', import.meta.url);
    const refs = readdirSync(source, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.tsx'))
      .flatMap(({ name }) => Array.from(readFileSync(new URL(name, source), 'utf8').matchAll(/\bterm=["'](\w+)["']/g), ([, key]) => key));
    expect(refs.length).toBeGreaterThan(10);
    for (const key of [...refs, ...Object.values(costTerms)]) expect(Object.hasOwn(glossary, key ?? '')).toBe(true);
  });
});
