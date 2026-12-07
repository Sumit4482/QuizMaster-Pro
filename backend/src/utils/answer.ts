/**
 * Single source of truth for answer checking, shared by solo quiz sessions and live games.
 *
 * Stored `correctAnswer` formats handled:
 *  - plain string / boolean / array of strings
 *  - MULTIPLE_CHOICE form format: { type: 'single' | 'multiple', indices: number[] } (resolved via options)
 *  - TRUE_FALSE form format:      { value: boolean }
 *  - TEXT_INPUT form format:      { type: 'exact' | 'contains' | 'regex', value: string, caseSensitive?: boolean }
 */

const norm = (v: unknown): string => String(v ?? '').trim().toLowerCase();

function optionList(options: any): any[] {
  if (Array.isArray(options)) return options;
  if (options && Array.isArray(options.options)) return options.options;
  return [];
}

function unquote(v: any): any {
  if (typeof v === 'string' && v.length > 1 && v.startsWith('"') && v.endsWith('"')) {
    try { return JSON.parse(v); } catch { /* keep raw */ }
  }
  return v;
}

/** Resolve any stored/submitted answer shape to a comparable primitive or array of primitives. */
function resolve(answer: any, options: any): any {
  answer = unquote(answer);
  if (answer && typeof answer === 'object' && !Array.isArray(answer)) {
    if (Array.isArray(answer.indices)) {
      const list = optionList(options);
      const picked = answer.indices.map((i: number) => list[i]).filter((o: any) => o !== undefined);
      return answer.type === 'multiple' || picked.length > 1 ? picked : picked[0];
    }
    if ('value' in answer) return answer.value;
  }
  return answer;
}

export function isAnswerCorrect(correctAnswer: any, userAnswer: any, options?: any): boolean {
  const correct = resolve(correctAnswer, options);
  const user = resolve(userAnswer, options);

  if (Array.isArray(correct)) {
    if (!Array.isArray(user)) return false;
    const a = user.map(norm).sort();
    const b = correct.map(norm).sort();
    return a.length === b.length && a.every((x, i) => x === b[i]);
  }

  // Text-input rules (exact | contains | regex)
  if (correctAnswer && typeof correctAnswer === 'object' && 'value' in correctAnswer && correctAnswer.type) {
    const expected = String(correct ?? '');
    const given = String(user ?? '');
    const sensitive = correctAnswer.caseSensitive === true;
    const [e, g] = sensitive ? [expected.trim(), given.trim()] : [norm(expected), norm(given)];
    switch (correctAnswer.type) {
      case 'contains': return g.includes(e);
      case 'regex':
        try { return new RegExp(expected, sensitive ? '' : 'i').test(given.trim()); } catch { return false; }
      default: return e === g;
    }
  }

  if (typeof correct === 'boolean' || norm(correct) === 'true' || norm(correct) === 'false') {
    return norm(user) === norm(correct);
  }
  if (typeof correct === 'string' || typeof correct === 'number') {
    return norm(user) === norm(correct);
  }
  return JSON.stringify(user) === JSON.stringify(correct);
}
