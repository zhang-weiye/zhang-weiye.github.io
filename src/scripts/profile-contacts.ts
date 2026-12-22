/** 虚构资料仅供查看，避免把测试者送到无关的真实账户。 */
function showContact(button: HTMLButtonElement, show: boolean) {
  const area = button.closest('.contact-area');
  const output = area?.querySelector<HTMLElement>('#example-contact');
  if (!area || !output) return;
  for (const item of area.querySelectorAll('button')) {
    item.setAttribute('aria-expanded', String(show && item === button));
  }
  output.hidden = !show;
  output.textContent = show ? 'Example only · ' + button.dataset.preview : '';
}
document.addEventListener('click', event => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest<HTMLButtonElement>('.profile-contacts button');
  if (button) showContact(button, button.getAttribute('aria-expanded') !== 'true');
  else if (!target.closest('.contact-area')) {
    const active = document.querySelector<HTMLButtonElement>('.profile-contacts button[aria-expanded="true"]');
    if (active) showContact(active, false);
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const active = document.querySelector<HTMLButtonElement>('.profile-contacts button[aria-expanded="true"]');
  if (active) { showContact(active, false); active.focus(); }
});
