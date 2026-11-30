/** Utilitários puros para o nome de apresentação do aprendiz. */

const NAME_PATTERN = /^[\p{L}][\p{L}\s.'-]{0,39}$/u;

export function isValidDisplayName(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0) return true; // vazio = sem nome (apaga o guardado)
  return NAME_PATTERN.test(trimmed);
}

/** Normaliza para guardar: sem espaços extra, no máximo 40 caracteres. */
export function sanitizeDisplayName(value: string): string | undefined {
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (trimmed.length === 0) return undefined;
  return trimmed.slice(0, 40);
}

/** Iniciais para o avatar (no máximo 2); string vazia se não houver nome. */
export function displayNameInitials(name: string | undefined): string {
  if (!name) return '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return (first + last).toUpperCase();
}
