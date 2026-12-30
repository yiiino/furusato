export function el<T extends Element = HTMLElement>(id: string): T {
  const found = document.getElementById(id)
  if (!found) throw new Error(`#${id} がありません`)
  return found as unknown as T
}
export const inputEl = (id: string) => el<HTMLInputElement>(id)
export const selectEl = (id: string) => el<HTMLSelectElement>(id)

export function find<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector)
  if (!found) throw new Error(`${selector} がありません`)
  return found
}

/** 入力欄を含む行。 */
export const lineOf = (id: string) => {
  const line = el(id).closest<HTMLElement>('.line')
  if (!line) throw new Error(`#${id} の行がありません`)
  return line
}
export const labelOf = (id: string) => find<HTMLLabelElement>(document, `label[for="${id}"]`)
/** 補足の small を除いた欄名。 */
export const labelText = (label: HTMLLabelElement) => label.firstChild?.textContent ?? ''
