import { describe, expect, it } from 'vitest';
import { parseIdeaList } from './parse';

describe('paste a list', () => {
  it('strips bullets, numbering and markdown; keeps links', () => {
    const r = parseIdeaList(`Here are ideas:
1. **Dudhsagar Falls** day trip
- Fort Aguada at sunset
• Thalassa for dinner https://thalassa.example/menu
* [ ] Spice plantation

2) Scuba at Grande Island`);
    expect(r.map((i) => i.title)).toEqual([
      'Here are ideas:',
      'Dudhsagar Falls day trip',
      'Fort Aguada at sunset',
      'Thalassa for dinner',
      'Spice plantation',
      'Scuba at Grande Island',
    ]);
    expect(r[3]).toMatchObject({ type: 'link', url: 'https://thalassa.example/menu' });
  });
});
