// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MobileMoreMenu } from '../components/MobileMoreMenu';

afterEach(cleanup);

describe('mais opções no telemóvel', () => {
  it('abre destinos reais, indica estado e fecha ao escolher', () => {
    render(<MobileMoreMenu pathname="/" />);
    const button = screen.getByRole('button', { name: 'Mais opções' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('navigation', { name: /mais opções de aprendizagem/i })).toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const menu = screen.getByRole('navigation', { name: /mais opções de aprendizagem/i });
    expect(button.getAttribute('aria-controls')).toBe(menu.id);
    for (const [label, href] of [['Praticar', '/practice'], ['Tutor', '/tutor'], ['Simulados', '/exames']]) {
      expect(within(menu).getByRole('link', { name: new RegExp(label) }).getAttribute('href')).toBe(href);
    }
    fireEvent.click(within(menu).getByRole('link', { name: /tutor/i }));
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
  it('fecha com Escape e devolve o foco ao botão', () => {
    render(<MobileMoreMenu pathname="/tutor" />);
    const button = screen.getByRole('button', { name: 'Mais opções' });
    fireEvent.click(button);
    expect(screen.getByRole('link', { name: /tutor/i }).getAttribute('aria-current')).toBe('page');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('navigation', { name: /mais opções de aprendizagem/i })).toBeNull();
    expect(document.activeElement).toBe(button);
  });
  it('fecha ao tocar fora e quando a rota muda', () => {
    const view = render(<MobileMoreMenu pathname="/" />);
    const button = screen.getByRole('button', { name: 'Mais opções' });
    fireEvent.click(button);
    fireEvent.pointerDown(document.body);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    view.rerender(<MobileMoreMenu pathname="/practice" />);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});
