// En el celu, al tocar un campo el teclado tapa la mitad de abajo de la
// pantalla. Esto lleva el campo al centro de lo que queda visible, en
// toda la app (también en el portal y en Ingresar).
export function mantenerCampoVisible() {
  const esCampo = (e: EventTarget | null): e is HTMLElement =>
    e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement

  const centrar = (el: HTMLElement) => {
    // Solo en pantallas táctiles: en la compu no hace falta
    if (!window.matchMedia('(pointer: coarse)').matches) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  document.addEventListener('focusin', (e) => {
    if (!esCampo(e.target)) return
    const el = e.target
    // Se espera a que el teclado termine de abrir
    window.setTimeout(() => centrar(el), 300)
  })

  // Si el teclado cambia de alto (sugerencias, autocompletar), se vuelve a centrar
  window.visualViewport?.addEventListener('resize', () => {
    const el = document.activeElement
    if (esCampo(el)) centrar(el)
  })
}
