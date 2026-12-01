// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RouteError from '../app/error';
import NotFound from '../app/not-found';

afterEach(cleanup);

describe('Ecrãs de falha e de caminho inexistente', () => {
  it('erro de rota: mostra recuperação honesta e o botão chama reset()', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const reset = vi.fn();
    render(<RouteError error={new Error('falha de teste')} reset={reset} />);
    expect(screen.getByRole('heading', { name: /este ecrã deu erro/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /voltar ao início/i }).getAttribute('href')).toBe('/');
    consoleError.mockRestore();
  });

  it('404: mantém a identidade e oferece o caminho de saída', () => {
    render(<NotFound />);
    expect(screen.getByRole('heading', { name: /este caminho não existe/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /voltar ao início/i }).getAttribute('href')).toBe('/');
  });
});
