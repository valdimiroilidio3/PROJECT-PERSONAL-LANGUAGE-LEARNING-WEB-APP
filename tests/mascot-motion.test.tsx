// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Mascot } from '../components/Mascot';

afterEach(cleanup);
describe('reações da Nori', () => {
  it('é estática por defeito, incluindo avatares em listas e navegação', () => {
    render(<Mascot />);
    expect(screen.getByRole('img', { name: /Nori/ }).getAttribute('class')).not.toContain('nori-reaction');
  });
  it.each(['greet', 'celebrate', 'encourage'] as const)('apresenta a reação pontual %s', (motion) => {
    render(<Mascot motion={motion} />);
    expect(screen.getByRole('img', { name: /Nori/ }).classList.contains(`nori-reaction-${motion}`)).toBe(true);
  });
});
