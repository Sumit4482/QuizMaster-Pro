import { isAnswerCorrect } from '../../utils/answer';

const mc = { options: ['3', '4', '5', '6'] };

describe('isAnswerCorrect', () => {
  it('matches plain strings case/space-insensitively', () => {
    expect(isAnswerCorrect('Paris', ' paris ')).toBe(true);
    expect(isAnswerCorrect('Paris', 'London')).toBe(false);
  });

  it('resolves multiple-choice index format via options', () => {
    const stored = { type: 'single', indices: [1] };
    expect(isAnswerCorrect(stored, '4', mc)).toBe(true);
    expect(isAnswerCorrect(stored, '3', mc)).toBe(false);
  });

  it('handles true/false in boolean, string and {value} forms', () => {
    expect(isAnswerCorrect(false, 'False')).toBe(true); // Boolean("False") would be wrongly true
    expect(isAnswerCorrect(true, 'true')).toBe(true);
    expect(isAnswerCorrect({ value: true }, true)).toBe(true);
    expect(isAnswerCorrect({ value: true }, false)).toBe(false);
  });

  it('handles text-input rules', () => {
    expect(isAnswerCorrect({ type: 'exact', value: 'Gold' }, 'gold')).toBe(true);
    expect(isAnswerCorrect({ type: 'contains', value: 'gold' }, 'pure gold bar')).toBe(true);
    expect(isAnswerCorrect({ type: 'regex', value: '^a+$' }, 'aaa')).toBe(true);
    expect(isAnswerCorrect({ type: 'exact', value: 'Gold', caseSensitive: true }, 'gold')).toBe(false);
  });

  it('compares multi-select arrays without mutating inputs', () => {
    const user = ['b', 'a'];
    expect(isAnswerCorrect(['a', 'b'], user)).toBe(true);
    expect(user).toEqual(['b', 'a']);
    expect(isAnswerCorrect(['a', 'b'], ['a'])).toBe(false);
  });
});
