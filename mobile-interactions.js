/* Small mobile interactions; no particle effects or scroll listeners. */
(() => {
  'use strict';
  const compact = matchMedia('(max-width:1080px)');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  document.documentElement.classList.add('has-mobile-feedback');
  const running = new Map();
  const enabled = () => compact.matches && !reduce.matches && !document.hidden;
  const controls = 'button,a,summary,[role="button"],[role="option"]';
  const cards = '.article-card,.article-list-card,.home-video-card,.video-card';
  let press = null;
  function cancel(element) { running.get(element)?.cancel(); running.delete(element); }
  function stop(group) {
    [...running].forEach(([element, animation]) => { if (!group || animation.group === group) cancel(element); });
    if (!group) clearPress();
  }
  function play(element, frames, options = {}, group = 'control') {
    if (!enabled() || !element || !element.getClientRects().length) return;
    cancel(element);
    const animation = element.animate(frames, { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)', ...options });
    animation.group = group; running.set(element, animation);
    animation.onfinish = animation.oncancel = () => { if (running.get(element) === animation) running.delete(element); };
  }
  document.addEventListener('mobile-navigation-change', event => {
    stop('menu');
    if (!event.detail.open || !enabled()) return;
    document.querySelectorAll('.nav-primary > a,.nav-secondary,.nav-utilities').forEach((element, i) => {
      play(element, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 320, delay: i * 28, fill: 'backwards' }, 'menu');
    });
  });
  const feedback = element => play(element, [{ scale: '.975' }, { scale: '1' }], { duration: 200 });
  const clearPress = (release = false) => {
    if (!press) return;
    const previous = press; press = null;
    previous.element.classList.remove('mobile-touch-pressed');
    if (previous.compression) {
      previous.compression.cancel();
      if (release) play(previous.element, [{ scale: '.978' }, { scale: '1' }], { duration: 210 });
    } else if (release && performance.now() - previous.at < 500) feedback(previous.element);
  };
  document.addEventListener('pointerdown', event => {
    clearPress();
    if (!enabled() || !event.isPrimary || event.button !== 0) return;
    const control = event.target.closest(controls);
    if (!control || control.matches(':disabled,[aria-disabled="true"]') || control.closest('[inert]') || control.matches('.comment-image,[data-gallery-src]')) return;
    // The home article's stretched link covers the card, but only wraps its CTA.
    const card = control.matches('a') && control.closest(cards);
    const element = card || control;
    press = { element, x: event.clientX, y: event.clientY, id: event.pointerId, at: performance.now() };
    if (card) {
      cancel(card);
      press.compression = card.animate([{ scale: '1' }, { scale: '.978' }],
        { duration: 100, easing: 'ease-out', fill: 'forwards' });
    } else element.classList.add('mobile-touch-pressed');
  }, { passive: true });
  document.addEventListener('pointermove', event => {
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x,event.clientY - press.y) > 10) clearPress();
  }, { passive: true });
  document.addEventListener('pointerup', event => { if (press?.id === event.pointerId) clearPress(true); }, { passive: true });
  document.addEventListener('pointercancel', () => clearPress(), { passive: true });
  window.addEventListener('blur', () => clearPress());
  document.addEventListener('keydown', event => {
    if (enabled() && !event.repeat && ['Enter',' '].includes(event.key) && event.target.matches(controls) && !event.target.matches(':disabled')) feedback(event.target.closest(cards) || event.target);
  });
  // Watch only semantic state changes, never animation style mutations.
  const states = new MutationObserver(records => {
    records.forEach(record => {
      const element = record.target;
      if (record.attributeName === 'open' && element.matches('.reading-toc-dialog')) {
        if (!element.open) { cancel(element); return; }
        play(element,[{ opacity: 0,transform: 'translateY(8px)' },{ opacity: 1,transform: 'translateY(0)' }],{ duration: 240 },'dialog');
      }

    });
  });
  states.observe(document.body,{ subtree: true,attributes: true,attributeFilter: ['open'] });
  const reset = () => { if (!enabled()) stop(); };
  compact.addEventListener('change',reset); reduce.addEventListener('change',reset);
  document.addEventListener('visibilitychange',reset);
  window.addEventListener('pagehide',() => stop());
})();
