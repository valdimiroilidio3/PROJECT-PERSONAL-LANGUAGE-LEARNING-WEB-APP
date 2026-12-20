// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DailyReminderManager, DailyReminderSettings } from '../components/DailyReminder';

const app = { profile: { onboarded: true, dailyGoalMinutes: 5 }, ready: true, completions: [], attempts: [] };
vi.mock('../components/AppContext', () => ({ useApp: () => app }));
vi.mock('../components/useGoalStreak', () => ({ useGoalStreak: () => ({ completedToday: false }) }));

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('lembrete diário', () => {
  it('degrada sem erro quando a API não existe', () => {
    vi.stubGlobal('Notification', undefined);
    render(<DailyReminderSettings />);
    expect(screen.getByText('As notificações não estão disponíveis neste browser.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Ativar lembrete' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('só ativa após autorização e permite desativar', async () => {
    const requestPermission = vi.fn().mockResolvedValue('granted');
    vi.stubGlobal('Notification', Object.assign(function () {}, { requestPermission, permission: 'granted' }));
    render(<DailyReminderSettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Ativar lembrete' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Desativar lembrete' })).toBeTruthy());
    expect(requestPermission).toHaveBeenCalledOnce();
    expect(localStorage.getItem('lumio.dailyReminder')).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Desativar lembrete' }));
    expect(localStorage.getItem('lumio.dailyReminder')).toBeNull();
  });
  it('não ativa quando a permissão é recusada', async () => {
    vi.stubGlobal('Notification', Object.assign(function () {}, { requestPermission: vi.fn().mockResolvedValue('denied'), permission: 'denied' }));
    render(<DailyReminderSettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Ativar lembrete' }));
    expect((await screen.findByRole('status')).textContent).toContain('permissão não foi concedida');
    expect(localStorage.getItem('lumio.dailyReminder')).toBeNull();
  });
  it('usa o service worker quando o browser não permite o construtor de notificações', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 2, 19));
    const showNotification = vi.fn().mockResolvedValue(undefined);
    const NotificationMock = Object.assign(function () { throw new TypeError('não suportado'); }, { permission: 'granted' });
    vi.stubGlobal('Notification', NotificationMock);
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: vi.fn().mockResolvedValue({ showNotification }) } });
    localStorage.setItem('lumio.dailyReminder', '1');
    render(<DailyReminderManager />);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(showNotification).toHaveBeenCalledOnce();
    expect(localStorage.getItem('lumio.dailyReminderLastSent')).toBeTruthy();
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });
  it('notifica no máximo uma vez por dia enquanto a aplicação está aberta', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 2, 19));
    const notify = vi.fn();
    const NotificationMock = Object.assign(function () { notify(); }, { permission: 'granted' });
    vi.stubGlobal('Notification', NotificationMock);
    localStorage.setItem('lumio.dailyReminder', '1');
    render(<DailyReminderManager />);
    expect(notify).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(5 * 60_000); window.dispatchEvent(new Event('focus')); });
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
