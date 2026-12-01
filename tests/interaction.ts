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
import { screen, waitFor } from '@testing-library/react';

export async function waitForButtonEnabled(name: string | RegExp): Promise<void> {
  await waitFor(() => {
    const button = screen.getByRole('button', { name }) as HTMLButtonElement;
    if (button.disabled) {
      throw new Error(`botão "${String(name)}" ainda desativado (seleção/input por confirmar)`);
    }
  });
}
