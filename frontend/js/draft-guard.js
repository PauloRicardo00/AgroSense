/* Rascunhos ficam na memória do navegador; senhas nunca são persistidas. */
window.AgroDraftGuard = (() => {
  const baselines = new WeakMap();
  const values = form => JSON.stringify(Array.from(form.elements).filter(el => el.name || el.matches('input,textarea,select'))
    .map(el => [el.name || el.id, el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value]));
  function remember(event) {
    const form = event.target.form;
    if (form && !baselines.has(form)) baselines.set(form, values(form));
  }
  document.addEventListener('focusin', remember);
  document.addEventListener('pointerdown', remember, true);
  document.addEventListener('keydown', remember, true);
  function dirtyForms() { return Array.from(document.forms).filter(form => baselines.has(form) && baselines.get(form) !== values(form)); }
  return {
    dirty: () => dirtyForms().length > 0,
    clear(form) { if (form) baselines.set(form, values(form)); },
    confirm(except) {
      const forms = dirtyForms().filter(form => form !== except);
      if (!forms.length) return true;
      if (!window.confirm('Há alterações não salvas. Sair desta tela e descartar o rascunho?')) return false;
      forms.forEach(form => baselines.delete(form));
      return true;
    }
  };
})();
