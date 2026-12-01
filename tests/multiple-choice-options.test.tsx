// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MultipleChoiceOptions } from '../components/MultipleChoiceOptions';

import { waitForButtonEnabled } from './interaction';

const options = ['Good night', 'Good morning', 'Good evening'];

afterEach(cleanup);

describe('MultipleChoiceOptions — contrato partilhado', () => {
  it('antes de responder: botões ativos, nome acessível = texto da opção, letras decorativas', async () => {
    const onSubmit = vi.fn();
    render(<MultipleChoiceOptions options={options} chosen={null} correctAnswer="Good morning" onSubmit={onSubmit} />);
    for (const option of options) {
      expect(screen.getByRole('button', { name: option })).toBeTruthy();
    }
    // Letras A/B/C existem visualmente mas ficam fora do nome acessível (aria-hidden).
    const letter = screen.getByText('A');
    expect(letter.closest('[aria-hidden="true"]')).toBeTruthy();
    // Tocar numa opção apenas a seleciona — nada é submetido automaticamente.
    fireEvent.click(screen.getByRole('button', { name: 'Good morning' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Good morning' }).getAttribute('aria-pressed')).toBe('true');
    // A confirmação é um passo explícito e visível.
    await waitForButtonEnabled('Verificar resposta');
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar resposta' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('Good morning');
  });

  it('a seleção é alterável antes da confirmação — vale a última escolha', async () => {
    const onSubmit = vi.fn();
    render(<MultipleChoiceOptions options={options} chosen={null} correctAnswer="Good morning" onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Good evening' }));
    fireEvent.click(screen.getByRole('button', { name: 'Good night' }));
    await waitForButtonEnabled('Verificar resposta');
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar resposta' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('Good night');
  });

  it('sem seleção o botão de confirmação está desativado', () => {
    render(<MultipleChoiceOptions options={options} chosen={null} correctAnswer="Good morning" onSubmit={vi.fn()} />);
    expect((screen.getByRole('button', { name: 'Verificar resposta' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('depois de responder corretamente: correta a verde, todos desativados', () => {
    render(<MultipleChoiceOptions options={options} chosen="Good morning" correctAnswer="Good morning" onSubmit={vi.fn()} />);
    const right = screen.getByRole('button', { name: 'Good morning' });
    expect(right.className).toContain('border-success');
    for (const option of options) expect((screen.getByRole('button', { name: option }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('depois de responder errado: escolhida a vermelho, resposta correta de verde', () => {
    render(<MultipleChoiceOptions options={options} chosen="Good night" correctAnswer="Good morning" onSubmit={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Good night' }).className).toContain('border-danger');
    expect(screen.getByRole('button', { name: 'Good morning' }).className).toContain('border-success');
  });

  it('resposta correta nunca fica exposta antes de responder (sem dicas no DOM interativo)', () => {
    render(<MultipleChoiceOptions options={options} chosen={null} correctAnswer="Good morning" onSubmit={vi.fn()} />);
    for (const option of options) {
      const button = screen.getByRole('button', { name: option });
      expect(button.className).not.toContain('border-success');
      expect(button.className).not.toContain('border-danger');
    }
  });
});
