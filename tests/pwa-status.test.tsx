// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PwaManager } from '../components/pwa/PwaManager';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('aviso de ligação', () => {
  it('não mostra um indicador online, mas avisa quando a ligação falha', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    render(<PwaManager />);
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent(window, new Event('offline'));
    expect(screen.getByRole('status').textContent).toMatch(/sem ligação/i);
    fireEvent(window, new Event('online'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/online/i)).toBeNull();
  });

  it('mostra o aviso se a página já for aberta sem ligação', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<PwaManager />);
    expect(screen.getByRole('status').textContent).toMatch(/sem ligação/i);
  });
});
