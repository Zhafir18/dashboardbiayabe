export const tanpaGerak = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// panel baru dianimasikan ketika sudah terlihat di layar
export const vReveal = {
  mounted(el) {
    if (tanpaGerak() || !('IntersectionObserver' in window)) return
    el.dataset.reveal = 'tunggu'
    el._io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      el.dataset.reveal = 'masuk'
      el._io.disconnect()
    }, { threshold: 0.08 })
    el._io.observe(el)
  },
  unmounted(el) { el._io?.disconnect() }
}
