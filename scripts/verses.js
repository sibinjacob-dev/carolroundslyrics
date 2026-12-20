const reader = document.querySelector('.verse-reader');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Start the entrance when each card becomes visible, including after scrolling.
const entrance = !reducedMotion.matches && 'IntersectionObserver' in window
  ? new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        entry.target.classList.add('entering');
      }
    })
  : null;

document.querySelectorAll('.verse-card').forEach((card) => {
  entrance?.observe(card);
  card.addEventListener('click', () => {
    const start = card.getBoundingClientRect();
    reader.querySelector('blockquote').textContent = card.querySelector('span').textContent;
    reader.querySelector('strong').textContent = card.querySelector('strong').textContent;
    reader.showModal();
    reader.scrollTop = 0;
    if (reducedMotion.matches) return;

    const end = reader.getBoundingClientRect();
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const dy = start.top + start.height / 2 - end.top - end.height / 2;
    reader.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${start.width / end.width}, ${start.height / end.height})`, opacity: 0.35 },
      { transform: 'none', opacity: 1 }
    ], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
});

reader.addEventListener('click', (event) => {
  if (event.target !== reader) return;
  const rect = reader.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) reader.close();
});
