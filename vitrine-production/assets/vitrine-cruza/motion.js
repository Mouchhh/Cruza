(() => {
  const hero = document.querySelector(".cruza-hero");
  const revealItems = [...document.querySelectorAll("[data-reveal]")];
  const scenes = [...document.querySelectorAll("[data-motion-progress]")];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
  let revealObserver;
  let frame = 0;
  let scrollDirty = true;
  let pointer = null;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let lastFrameTime = 0;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function setValue(element, property, value) {
    const formatted = value.toFixed(4);
    if (element.style.getPropertyValue(property) !== formatted) {
      element.style.setProperty(property, formatted);
    }
  }

  function schedule() {
    if (!frame && !document.hidden && !reducedMotion.matches) {
      frame = requestAnimationFrame(render);
    }
  }

  function render(now) {
    frame = 0;
    const heroRect = hero && (scrollDirty || pointer) ? hero.getBoundingClientRect() : null;
    const sceneRects = scrollDirty ? scenes.map(scene => scene.getBoundingClientRect()) : null;
    const height = window.innerHeight;
    if (scrollDirty && heroRect) {
      setValue(hero, "--hero-progress", clamp(-heroRect.top / Math.max(1, heroRect.height), 0, 1));
    }
    if (sceneRects) {
      sceneRects.forEach((rect, index) => {
        const progress = (height - rect.top) / Math.max(1, height + rect.height);
        setValue(scenes[index], "--section-progress", clamp(progress, 0, 1));
      });
    }
    scrollDirty = false;

    if (!hero) return;
    if (pointer && heroRect) {
      const { x, y } = pointer;
      const inside = x >= heroRect.left && x <= heroRect.right && y >= heroRect.top && y <= heroRect.bottom;
      targetX = inside ? clamp(2 * (x - heroRect.left) / Math.max(1, heroRect.width) - 1, -1, 1) : 0;
      targetY = inside ? clamp(2 * (y - heroRect.top) / Math.max(1, heroRect.height) - 1, -1, 1) : 0;
    }

    const elapsed = lastFrameTime ? Math.min(64, now - lastFrameTime) : 16;
    const ease = 1 - Math.exp(-elapsed / 70);
    const approach = (value, target) => Math.abs(value - target) < 0.001 ? target : value + (target - value) * ease;
    currentX = approach(currentX, targetX);
    currentY = approach(currentY, targetY);
    setValue(hero, "--pointer-x", currentX);
    setValue(hero, "--pointer-y", currentY);
    if (currentX !== targetX || currentY !== targetY) {
      lastFrameTime = now;
      schedule();
    } else {
      lastFrameTime = 0;
    }
  }

  function layoutChanged() {
    scrollDirty = true;
    schedule();
  }

  function releasePointer() {
    pointer = null;
    targetX = targetY = 0;
    schedule();
  }

  function reveal(item) {
    item.dataset.inView = "true";
    revealObserver?.unobserve(item);
  }

  function configureMotion() {
    revealObserver?.disconnect();
    if (reducedMotion.matches || !("IntersectionObserver" in window)) {
      revealItems.forEach(reveal);
    } else {
      revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) reveal(entry.target);
        });
      });
      revealItems.filter(item => !item.dataset.inView).forEach(item => revealObserver.observe(item));
    }
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = lastFrameTime = 0;
      pointer = null;
      currentX = currentY = targetX = targetY = 0;
      if (hero) {
        ["--hero-progress", "--pointer-x", "--pointer-y"].forEach(name => hero.style.removeProperty(name));
      }
      scenes.forEach(scene => scene.style.removeProperty("--section-progress"));
    } else {
      layoutChanged();
    }
    document.documentElement.dataset.motionReady = "true";
  }

  hero?.addEventListener("pointermove", event => {
    if (reducedMotion.matches || !finePointer.matches || event.pointerType === "touch") return;
    pointer = { x: event.clientX, y: event.clientY };
    schedule();
  }, { passive: true });
  hero?.addEventListener("pointerleave", releasePointer);
  hero?.addEventListener("pointercancel", releasePointer);
  window.addEventListener("blur", releasePointer);
  window.addEventListener("scroll", layoutChanged, { passive: true });
  window.addEventListener("resize", layoutChanged);
  window.addEventListener("load", layoutChanged, { once: true });
  window.addEventListener("pageshow", layoutChanged);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = lastFrameTime = 0;
      releasePointer();
    } else {
      layoutChanged();
    }
  });
  document.addEventListener("focusin", event => {
    const item = event.target.closest("[data-reveal]");
    if (item) reveal(item);
  });
  if ("ResizeObserver" in window) {
    const sizeObserver = new ResizeObserver(layoutChanged);
    sizeObserver.observe(document.body);
  }
  reducedMotion.addEventListener("change", configureMotion);
  finePointer.addEventListener("change", releasePointer);
  configureMotion();
})();
