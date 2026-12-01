/**
 * Helpers partilhados de interação — sem estas esperas, clicar no botão de
 * confirmação imediatamente depois da última seleção dependia de a reação
 * do React já ter committed (o botão começa `disabled` e só fica ativo com
 * a seleção). Sob carga (CI, 2 vCPUs) isso produzia no-ops intermitentes:
 * o clique chegava a um botão ainda desativado e o teste ficava à espera
 * de um feedback que nunca foi submetido.
 *
 * Esperar o botão ficar ativo é a condição EXATA que o aluno vê — não
 * enfraquece expectativas, apenas elimina a corrida.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react';

export async function waitForButtonEnabled(name: string | RegExp): Promise<void> {
  await waitFor(() => {
    const button = screen.getByRole('button', { name }) as HTMLButtonElement;
    if (button.disabled) {
      throw new Error(`botão "${String(name)}" ainda desativado (seleção/input por confirmar)`);
    }
  });
}

/**
 * Toca numa opção de escolha única e espera pela marcação de seleção
 * (aria-pressed). Sob carga extrema, o React pode substituir o nó entre o
 * findBy e o fireEvent — o clique perde-se silenciosamente e os botões
 * dependentes continuam desativados. Aqui re-consultamos o botão a cada
 * tentativa (nunca reutilizamos um nó possivelmente destacado) e repetimos
 * até a seleção estar comprometida. A opção é rádio-like: repetir é
 * idempotente e não submete nada.
 */
export async function selectOption(name: string): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const button = await screen.findByRole('button', { name });
    if (button.getAttribute('aria-pressed') === 'true') return;
    fireEvent.click(button);
    try {
      await waitFor(() => {
        const current = screen.queryByRole('button', { name });
        if (!current || current.getAttribute('aria-pressed') !== 'true') {
          throw new Error(`opção "${name}" ainda por selecionar`);
        }
      }, { timeout: 2000 });
      return;
    } catch {
      /* clique possivelmente perdido (nó substituído a meio do render) — repete */
    }
  }
  throw new Error(`não foi possível selecionar a opção "${name}"`);
}
