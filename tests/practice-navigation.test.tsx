// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PracticeNavigation } from '../components/PracticeNavigation';

afterEach(cleanup);

describe('navegação entre áreas de prática', () => {
  it.each(['/review', '/practice', '/mistakes', '/vocabulary'] as const)('assinala apenas a página atual: %s', (current) => {
    render(<PracticeNavigation current={current} />);
    const nav = screen.getByRole('navigation', { name: 'Áreas de prática' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/review', '/practice', '/mistakes', '/vocabulary']);
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page')).toHaveLength(1);
    expect(links.find((link) => link.getAttribute('aria-current') === 'page')?.getAttribute('href')).toBe(current);
  });
});
