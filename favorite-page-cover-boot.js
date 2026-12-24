(function installFavoritePageCoverBoot(global) {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  const shadowRoot = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial !important;
      position: fixed !important;
      z-index: 2147483647 !important;
      inset: 0 !important;
      display: block !important;
      pointer-events: auto !important;
    }

    .veil {
      position: fixed;
      z-index: 2147483647;
      inset: 0;
      background: #080808;
    }
  `;
  const veil = document.createElement("div");
  veil.className = "veil";
  shadowRoot.append(style, veil);

  let observer;
  const remove = () => {
    observer?.disconnect();
    host.remove();
    delete global.__joydashFavoritePageStartupVeil;
  };
  const append = () => {
    if (!document.documentElement) {
      return false;
    }
    document.documentElement.append(host);
    return true;
  };
  if (!append()) {
    observer = new MutationObserver(() => {
      if (append()) {
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true });
  }
  global.__joydashFavoritePageStartupVeil = Object.freeze({ remove });
})(globalThis);
