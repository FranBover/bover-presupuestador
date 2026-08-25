/**
 * Deja un texto listo para comparar: sin tildes, sin mayusculas y sin espacios
 * de sobra. "Milla Norma" y "milla norma" y "MILLÁ NORMA" dan lo mismo.
 *
 * NFD separa la letra de su tilde y el rango ̀-ͯ borra las tildes
 * sueltas. La ñ tambien se separa, asi que "Peña" queda "pena": es lo que se
 * quiere para buscar.
 */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/** Si `aguja` aparece en cualquier parte de `pajar`, ignorando tildes y mayusculas. */
export function contiene(pajar: string, aguja: string): boolean {
  return normalizar(pajar).includes(normalizar(aguja))
}
