import { BadRequestException } from '@nestjs/common';
import { ParseIdPipe } from './parse-id.pipe';

describe('ParseIdPipe (B-04)', () => {
  const pipe = new ParseIdPipe();

  it.each([
    ['24', 24],
    ['1', 1],
    ['2147483647', 2147483647],
  ])('acepta %p → %p', (input, expected) => {
    expect(pipe.transform(input)).toBe(expected);
  });

  it.each([
    '1e2',
    '0x10',
    '1.0',
    ' 5',
    '5 ',
    '+5',
    '-1',
    '0',
    '2147483648',
    'abc',
    '',
  ])('rechaza el texto %p con 400', (input) => {
    expect(() => pipe.transform(input)).toThrow(BadRequestException);
  });

  it('rechaza un valor ya convertido a número (debe recibir el texto original)', () => {
    expect(() => pipe.transform(100)).toThrow(BadRequestException);
  });
});
