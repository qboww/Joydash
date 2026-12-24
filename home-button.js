if (!globalThis.__joydashHomeButtonInstalled) {
  globalThis.__joydashHomeButtonInstalled = true;

  const host = document.createElement("div");
  host.hidden = true;
  const shadowRoot = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial !important;
      position: fixed !important;
      z-index: 2147483647 !important;
      right: 16px !important;
      bottom: 16px !important;
      display: block !important;
      width: 42px !important;
      height: auto !important;
      color-scheme: dark !important;
      pointer-events: auto !important;
    }

    :host([hidden]) {
      display: none !important;
    }

    .button-stack {
      position: relative;
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .button-stack > button {
      all: initial;
      box-sizing: border-box;
      width: 42px;
      height: 42px;
      display: grid;
      place-items: center;
      border: 1px solid rgba(255, 255, 255, 0.28);
      border-radius: 12px;
      background: rgba(15, 15, 18, 0.9);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.38);
      color: #f5f5f5;
      cursor: pointer;
      opacity: 0.82;
      transition: opacity 140ms ease, background-color 140ms ease, border-color 140ms ease;
      -webkit-tap-highlight-color: transparent;
    }

    .button-stack > button[hidden] {
      display: none;
    }

    .button-stack > button:hover,
    .button-stack > button:focus-visible {
      border-color: #fff;
      background: rgba(32, 32, 36, 0.98);
      opacity: 1;
    }

    .button-stack > button:focus-visible {
      outline: 2px solid #fff;
      outline-offset: 3px;
    }

    .button-stack > button:disabled {
      cursor: progress;
    }

    .discreet-cover > .button-stack {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 2147483647;
      width: 42px;
    }

    .discreet-cover {
      box-sizing: border-box;
      width: 100vw;
      height: 100vh;
      max-width: none;
      max-height: none;
      margin: 0;
      border: 0;
      padding: 24px;
      display: grid;
      place-items: center;
      position: fixed;
      z-index: 10000;
      inset: 0;
      background: #080808;
      color: #f7f0eb;
      font-family: Roboto, "Segoe UI", Arial, sans-serif;
    }

    .discreet-cover::backdrop {
      background: transparent;
    }

    .discreet-cover[hidden] {
      display: none;
    }

    .discreet-cover-panel {
      box-sizing: border-box;
      width: min(380px, 100%);
      padding: 28px;
      border: 1px solid rgba(235, 206, 171, 0.18);
      border-radius: 16px;
      background: #0e0e0e;
      text-align: center;
    }

    .discreet-cover-panel h1 {
      margin: 0;
      font-size: clamp(24px, 5vw, 34px);
      font-weight: 400;
      letter-spacing: -0.035em;
    }

    .discreet-cover-panel > p:not(.eyebrow) {
      margin: 10px 0 0;
      color: #8b9099;
      font-size: 12px;
      line-height: 1.5;
    }

    .home-icon {
      width: 20px;
      height: 20px;
      display: block;
      object-fit: contain;
      pointer-events: none;
    }

    @media (prefers-reduced-motion: reduce) {
      .button-stack > button {
        transition: none;
      }
    }
  `;

  const buttonStack = document.createElement("div");
  buttonStack.className = "button-stack";
  const coverButton = document.createElement("button");
  coverButton.type = "button";
  coverButton.className = "cover-button";
  coverButton.setAttribute("aria-label", "Cover this favorite page");
  coverButton.title = "Cover this favorite page";
  const coverIcon = document.createElement("img");
  coverIcon.className = "home-icon";
  coverIcon.src = browser.runtime.getURL("icons/ui/hide.svg");
  coverIcon.alt = "";
  coverIcon.setAttribute("aria-hidden", "true");
  coverButton.append(coverIcon);

  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", "Return to Joydash home page");
  button.title = "Return to Joydash";
  const icon = document.createElement("img");
  icon.className = "home-icon";
  icon.src = browser.runtime.getURL("icons/ui/home.svg");
  icon.alt = "";
  icon.setAttribute("aria-hidden", "true");
  button.append(icon);
  buttonStack.append(coverButton, button);

  const { element: coverScreen } = globalThis.JoydashDiscreetCover.create(document);
  let startupVeil = globalThis.__joydashFavoritePageStartupVeil ?? null;
  let pageStateKnown = false;

  function removeStartupVeilIfResolved() {
    if (!pageStateKnown ||
        (isFavoritePage &&
         discreetModeEnabled &&
         discreetModeContext !== "both" &&
         !fullscreenStateKnown)) {
      return;
    }
    startupVeil?.remove();
    startupVeil = null;
  }

  let homeButtonEnabled = false;
  let isFullscreen = false;
  let fullscreenStateKnown = false;
  let isFavoritePage = false;
  let discreetModeEnabled = false;
  let discreetModeContext = "both";
  let discreetCoverActive = false;
  const isDiscreetModeContextActive = () => discreetModeContext === "both" ||
    (fullscreenStateKnown &&
      ((discreetModeContext === "fullscreen" && isFullscreen) ||
       (discreetModeContext === "windowed" && !isFullscreen)));
  const shouldShowDiscreetCover = () => isFavoritePage &&
    discreetModeEnabled &&
    discreetCoverActive &&
    isDiscreetModeContextActive();
  const coveredPageTitle = "Joydash";
  const coveredFaviconUrl = browser.runtime.getURL("icons/homeboard-32.png");
  let originalPageTitle = null;
  const originalFaviconHrefs = new Map();
  const insertedFaviconLinks = new Set();
  let pageTitleObserver = null;
  const updateFavicon = (covered) => {
    if (!document.head) {
      return;
    }
    if (covered) {
      let faviconLinks = [...document.head.querySelectorAll('link[rel~="icon"]')];
      if (faviconLinks.length === 0) {
        const insertedFavicon = document.createElement("link");
        insertedFavicon.rel = "icon";
        originalFaviconHrefs.set(insertedFavicon, null);
        insertedFaviconLinks.add(insertedFavicon);
        document.head.append(insertedFavicon);
        faviconLinks = [insertedFavicon];
      }
      for (const link of faviconLinks) {
        if (!originalFaviconHrefs.has(link)) {
          originalFaviconHrefs.set(link, link.getAttribute("href"));
        }
        if (link.href !== coveredFaviconUrl) {
          link.href = coveredFaviconUrl;
        }
      }
      return;
    }
    for (const [link, originalHref] of originalFaviconHrefs) {
      if (insertedFaviconLinks.has(link)) {
        link.remove();
      } else if (originalHref === null) {
        link.removeAttribute("href");
      } else {
        link.setAttribute("href", originalHref);
      }
    }
    originalFaviconHrefs.clear();
    insertedFaviconLinks.clear();
  };
  const updatePageTitle = (covered) => {
    if (covered) {
      if (!pageTitleObserver) {
        originalPageTitle = document.title;
        pageTitleObserver = new MutationObserver(() => {
          if (!shouldShowDiscreetCover()) {
            return;
          }
          if (document.title !== coveredPageTitle) {
            originalPageTitle = document.title;
            document.title = coveredPageTitle;
          }
          updateFavicon(true);
        });
        pageTitleObserver.observe(document.head, {
          childList: true,
          characterData: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["href", "rel"]
        });
      }
      if (document.title !== coveredPageTitle) {
        originalPageTitle = document.title;
        document.title = coveredPageTitle;
      }
      updateFavicon(true);
      return;
    }
    if (!pageTitleObserver) {
      return;
    }
    pageTitleObserver.disconnect();
    pageTitleObserver = null;
    if (document.title === coveredPageTitle && originalPageTitle !== null) {
      document.title = originalPageTitle;
    }
    originalPageTitle = null;
    updateFavicon(false);
  };
  let fullscreenExitPending = false;
  const updateHomeButtonVisibility = () => {
    const showHomeActions = homeButtonEnabled && isFullscreen && !document.fullscreenElement;
    const showCoverAction = isFavoritePage &&
      discreetModeEnabled &&
      isDiscreetModeContextActive();
    const showDiscreetCover = shouldShowDiscreetCover();
    host.hidden = !showHomeActions && !showCoverAction && !showDiscreetCover;
    button.hidden = !showHomeActions || showDiscreetCover;
    coverButton.hidden = !showCoverAction;
    coverButton.title = showDiscreetCover ? "Reveal this favorite page" : "Cover this favorite page";
    coverButton.setAttribute(
      "aria-label",
      showDiscreetCover ? "Reveal this favorite page" : "Cover this favorite page"
    );
    if (showDiscreetCover) {
      if (document.fullscreenElement && !fullscreenExitPending) {
        fullscreenExitPending = true;
        document.exitFullscreen().catch((error) => {
          console.error("Could not exit page fullscreen before covering it.", error);
        }).finally(() => {
          fullscreenExitPending = false;
        });
      }
      if (buttonStack.parentNode !== coverScreen) {
        coverScreen.append(buttonStack);
      }
      coverScreen.hidden = false;
      if (!coverScreen.open && coverScreen.isConnected) {
        coverScreen.showModal();
      }
    } else {
      if (coverScreen.open) {
        coverScreen.close();
      }
      if (buttonStack.parentNode !== shadowRoot) {
        shadowRoot.append(buttonStack);
      }
      coverScreen.hidden = true;
    }
    updatePageTitle(showDiscreetCover);
  };
  let fullscreenPortConnected = true;
  const fullscreenPort = browser.runtime.connect({ name: "joydash-home-button" });
  fullscreenPort.onMessage.addListener((message) => {
    if (message?.type === "joydash:cover-if-backgrounded") {
      coverFavoritePageWhenBackgrounded();
      return;
    }
    if (message?.type === "joydash:page-state") {
      const wasCovered = shouldShowDiscreetCover();
      isFavoritePage = message.favorite === true;
      discreetModeEnabled = message.discreetModeEnabled === true;
      discreetModeContext = ["both", "fullscreen", "windowed"].includes(message.discreetModeContext)
        ? message.discreetModeContext
        : "both";
      discreetCoverActive = message.covered === true;
      pageStateKnown = true;
      updateHomeButtonVisibility();
      removeStartupVeilIfResolved();
      if (shouldShowDiscreetCover() && !wasCovered) {
        coverScreen.focus();
      }
      return;
    }
    if (message?.type === "joydash:page-state-error") {
      console.error("Could not determine whether this is a Joydash favorite page:", message.message);
      pageStateKnown = true;
      startupVeil?.remove();
      startupVeil = null;
      return;
    }
    if (message?.type === "joydash:cover-error") {
      console.error("Could not update the Joydash cover:", message.message);
      return;
    }
    if (message?.type !== "joydash:fullscreen-state") {
      return;
    }
    const wasCovered = shouldShowDiscreetCover();
    isFullscreen = message.fullscreen === true;
    fullscreenStateKnown = true;
    updateHomeButtonVisibility();
    removeStartupVeilIfResolved();
    if (shouldShowDiscreetCover() && !wasCovered) {
      coverScreen.focus();
    }
  });
  document.addEventListener("fullscreenchange", updateHomeButtonVisibility);
  let lastActivityReportAt = 0;
  const reportActivity = (event) => {
    if (!event.isTrusted) {
      return;
    }
    const now = Date.now();
    if (now - lastActivityReportAt < 1_000) {
      return;
    }
    lastActivityReportAt = now;
    fullscreenPort.postMessage({ type: "joydash:activity" });
  };
  const reportMediaState = () => {
    const playing = [...document.querySelectorAll("video, audio")].some((media) =>
      !media.paused && !media.ended
    );
    fullscreenPort.postMessage({
      type: "joydash:media-state",
      playing
    });
  };
  for (const eventName of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) {
    document.addEventListener(eventName, reportActivity, true);
  }
  for (const eventName of ["play", "playing", "pause", "ended"]) {
    document.addEventListener(eventName, reportMediaState, true);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", reportMediaState, { once: true });
  } else {
    reportMediaState();
  }
  function coverFavoritePageWhenBackgrounded() {
    if (!isFavoritePage ||
        !discreetModeEnabled ||
        !isDiscreetModeContextActive() ||
        discreetCoverActive) {
      return;
    }
    discreetCoverActive = true;
    updateHomeButtonVisibility();
    fullscreenPort.postMessage({ type: "joydash:cover-favorite-page" });
  }
  window.addEventListener("blur", coverFavoritePageWhenBackgrounded);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      coverFavoritePageWhenBackgrounded();
    }
  });
  document.addEventListener("DOMContentLoaded", () => {
    if (shouldShowDiscreetCover()) {
      updateHomeButtonVisibility();
    }
  }, { once: true });
  fullscreenPort.onDisconnect.addListener(() => {
    fullscreenPortConnected = false;
    isFullscreen = false;
    fullscreenStateKnown = false;
    discreetCoverActive = false;
    updateHomeButtonVisibility();
    host.remove();
    if (startupVeil) {
      console.error("Joydash disconnected before it could verify this page.");
      startupVeil.remove();
      startupVeil = null;
    }
  });
  window.addEventListener("resize", () => {
    if (fullscreenPortConnected) {
      fullscreenPort.postMessage({ type: "joydash:refresh-fullscreen-state" });
    }
  });
  button.addEventListener("click", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    button.disabled = true;
    try {
      const result = await browser.runtime.sendMessage({
        type: "joydash:return-home"
      });
      if (!result?.ok) {
        throw new Error("The Joydash page could not be opened.");
      }
    } catch (error) {
      console.error("Could not return to Joydash:", error);
      button.disabled = false;
      button.title = "Could not return to Joydash";
    }
  });
  coverButton.addEventListener("click", () => {
    fullscreenPort.postMessage({
      type: discreetCoverActive
        ? "joydash:reveal-favorite-page"
        : "joydash:cover-favorite-page"
    });
  });
  document.addEventListener("keydown", (event) => {
    if (!shouldShowDiscreetCover()) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      fullscreenPort.postMessage({ type: "joydash:reveal-favorite-page" });
    } else if (event.key === "Tab") {
      event.preventDefault();
      coverButton.focus();
    }
  }, true);
  document.addEventListener("focusin", (event) => {
    if (shouldShowDiscreetCover() &&
        !event.composedPath().includes(host)) {
      coverScreen.focus();
    }
  }, true);

  shadowRoot.append(style, buttonStack, coverScreen);
  const appendHost = () => {
    if (!document.documentElement) {
      return false;
    }
    document.documentElement.append(host);
    updateHomeButtonVisibility();
    if (shouldShowDiscreetCover()) {
      coverScreen.focus();
    }
    return true;
  };
  if (!appendHost()) {
    const rootObserver = new MutationObserver(() => {
      if (appendHost()) {
        rootObserver.disconnect();
      }
    });
    rootObserver.observe(document, { childList: true });
  }

  let homeButtonPreferenceChanged = false;
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.showHomeButton) {
      return;
    }
    homeButtonPreferenceChanged = true;
    homeButtonEnabled = changes.showHomeButton.newValue !== false;
    updateHomeButtonVisibility();
  });
  browser.storage.local.get("showHomeButton")
    .then((preferences) => {
      if (!homeButtonPreferenceChanged) {
        homeButtonEnabled = preferences.showHomeButton !== false;
        updateHomeButtonVisibility();
      }
    })
    .catch((error) => console.error("Could not read the Joydash Home button setting:", error));
}
