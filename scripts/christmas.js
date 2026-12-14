(() => {
  const backdrop = document.querySelector('.christmas-backdrop');
  if (!backdrop) return;

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const motifs = ['snowball', 'snowflake', 'gift', 'tree', 'ornament', 'cane', 'star', 'bell', 'holly'];
  const lanes = 14;
  const particles = document.createDocumentFragment();
  const between = (min, max) => min + Math.random() * (max - min);

  for (let index = 0; index < lanes * 2; index++) {
    const lane = index % lanes;
    const isExtra = index >= lanes;
    const motif = motifs[index % motifs.length];
    const isSnowball = motif === 'snowball';
    const duration = between(24, 42);
    // Offset each lane in both axes so the first frame already fills the viewport.
    const phase = ((lane * 5) % lanes + between(.15, .85)) / lanes;
    const particle = document.createElement('span');
    particle.className = isExtra ? 'christmas-particle christmas-particle-extra' : 'christmas-particle';
    particle.style.setProperty('--x', `${(lane + (isExtra ? between(.58, .88) : between(.15, .42))) * 100 / lanes}%`);
    particle.style.setProperty('--size', `${isSnowball ? between(8, 13) : between(16, 30)}px`);
    particle.style.setProperty('--opacity', between(.78, 1));
    particle.style.setProperty('--duration', `${duration}s`);
    particle.style.setProperty('--delay', `${-duration * phase}s`);
    particle.style.setProperty('--drift', `${between(-24, 24)}px`);
    particle.style.setProperty('--sway', `${between(4, 12)}px`);
    particle.style.setProperty('--tilt', `${between(6, 22)}deg`);
    particle.style.setProperty('--sway-duration', `${between(4, 8)}s`);

    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('focusable', 'false');
    const shape = document.createElementNS(svgNamespace, 'use');
    shape.setAttribute('href', `#christmas-${motif}`);
    svg.append(shape);
    particle.append(svg);
    particles.append(particle);
  }

  backdrop.append(particles);
})();
