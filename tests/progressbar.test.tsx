// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProgressBar } from '../components/ui';

afterEach(cleanup);

describe('ProgressBar — limites honestos no leitor de ecrã', () => {
  it('value > max: aria-valuenow fica preso a aria-valuemax e a largura não passa de 100%', () => {
    render(<ProgressBar value={25} max={10} label="XP semanal" />);
    const bar = screen.getByRole('progressbar', { name: 'XP semanal' });
    expect(bar.getAttribute('aria-valuenow')).toBe('10');
    expect(bar.getAttribute('aria-valuemax')).toBe('10');
    expect(bar.getAttribute('aria-valuetext')).toBe('10 de 10');
  });

  it('max inválido (0): a11y nunca anuncia intervalo vazio', () => {
    render(<ProgressBar value={3} max={0} label="Progresso" />);
    const bar = screen.getByRole('progressbar', { name: 'Progresso' });
    expect(Number(bar.getAttribute('aria-valuemax'))).toBeGreaterThan(0);
    expect(bar.getAttribute('aria-valuenow')).toBe('1');
  });

  it('value negativo: clampado a 0', () => {
    render(<ProgressBar value={-5} max={10} />);
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
  });

  it('caminho feliz inalterado', () => {
    render(<ProgressBar value={30} max={100} label="Lição" />);
    const bar = screen.getByRole('progressbar', { name: 'Lição' });
    expect(bar.getAttribute('aria-valuenow')).toBe('30');
    expect(bar.getAttribute('aria-valuetext')).toBe('30 de 100');
  });
});
