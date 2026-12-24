export function createDiscreetModeController({
  browser,
  document,
  dashboardPage,
  historyHoverPreview,
  toggleButton,
  enabledCheckbox,
  favoritePagesCheckbox,
  autoMuteCheckbox,
  autoCoverTimeoutSelect,
  pauseAutoCoverCheckbox,
  contextSelect,
  cover,
  status,
  homeButtonCheckbox,
  historyStatus,
  onCoverChange
}) {
  let enabled = true;
  let favoritePagesEnabled = true;
  let autoMuteEnabled = true;
  let autoCoverAfterMinutes = 15;
  let pauseAutoCoverDuringMedia = false;
  let context = "both";
  let coverActive = false;
  let initialized = false;
  let isFullscreen = false;
  let fullscreenStateKnown = false;
  const dashboardPagePort = browser.runtime.connect({ name: "joydash-dashboard-page" });
  const bootCover = document.querySelector("#discreet-cover-boot");
  const bootStatus = document.querySelector("#discreet-cover-boot-status");

  function isContextActive() {
    return context === "both" ||
      !fullscreenStateKnown ||
      (context === "fullscreen" && isFullscreen) ||
      (context === "windowed" && !isFullscreen);
  }

  function isCoverVisible() {
    return enabled && coverActive && isContextActive();
  }

  function setCoverVisible(visible) {
    if (visible) {
      cover.hidden = false;
      if (!cover.open && cover.isConnected) {
        cover.showModal();
      }
      return;
    }
    if (cover.open) {
      cover.close();
    }
    cover.hidden = true;
  }

  function updateUI() {
    const coverVisible = isCoverVisible();
    const contextActive = isContextActive();
    toggleButton.hidden = !enabled ||
      !contextActive ||
      (context !== "both" && !fullscreenStateKnown);
    toggleButton.setAttribute("aria-pressed", String(coverVisible));
    setCoverVisible(coverVisible);
    enabledCheckbox.checked = enabled;
    autoMuteCheckbox.checked = autoMuteEnabled;
    autoCoverTimeoutSelect.value = String(autoCoverAfterMinutes);
    pauseAutoCoverCheckbox.checked = pauseAutoCoverDuringMedia;
    contextSelect.value = context;
    dashboardPage.inert = coverVisible;
    historyHoverPreview.inert = coverVisible;
    status.textContent = coverVisible
      ? "Press Escape to reveal Joydash."
      : "";
    if (coverVisible && !document.hidden) {
      cover.focus();
    }
    onCoverChange();
  }

  async function setCover(active) {
    if (active && !enabled) {
      return;
    }
    if (active && context !== "both" && !fullscreenStateKnown) {
      throw new Error("Wait until Firefox reports the window mode before covering Joydash.");
    }
    if (active && !isContextActive()) {
      throw new Error("Discreet mode is not available in this window mode.");
    }
    await browser.storage.session.set({ discreetCoverActive: active });
    coverActive = active;
    updateUI();
    if (!isCoverVisible() && !toggleButton.hidden) {
      toggleButton.focus();
    }
  }

  async function setEnabled(value) {
    const wasCovered = coverActive;
    await browser.storage.session.set({ discreetCoverActive: false });
    try {
      await browser.storage.local.set({ discreetModeEnabled: value });
    } catch (error) {
      if (wasCovered) {
        try {
          await browser.storage.session.set({ discreetCoverActive: true });
        } catch (restoreError) {
          throw new Error(
            `Could not save discreet mode: ${error.message}. The cover could not be restored: ${restoreError.message}`
          );
        }
      }
      throw error;
    }
    enabled = value;
    coverActive = false;
    updateUI();
  }

  async function setContext(value) {
    if (!["both", "fullscreen", "windowed"].includes(value)) {
      throw new Error("Choose F11 full-screen, windowed, or both modes.");
    }
    await browser.storage.local.set({ discreetModeContext: value });
    context = value;
    updateUI();
  }

  async function setFavoritePagesEnabled(value) {
    await browser.storage.local.set({ coverFavoritePagesEnabled: value });
    favoritePagesEnabled = value;
  }

  async function setAutoMuteEnabled(value) {
    await browser.storage.local.set({ autoMuteOnBlur: value });
    autoMuteEnabled = value;
  }

  async function setAutoCoverAfterMinutes(value) {
    if (![0, 1, 3, 5, 10, 15].includes(value)) {
      throw new Error("Choose Off or an inactivity timeout from 1 to 15 minutes.");
    }
    await browser.storage.local.set({ autoCoverAfterMinutes: value });
    autoCoverAfterMinutes = value;
  }

  async function setPauseAutoCoverDuringMedia(value) {
    await browser.storage.local.set({ pauseAutoCoverDuringMedia: value });
    pauseAutoCoverDuringMedia = value;
  }

  async function initialize() {
    const [preferences, session] = await Promise.all([
      browser.storage.local.get([
        "discreetModeEnabled",
        "showHomeButton",
        "coverFavoritePagesEnabled",
        "autoMuteOnBlur",
        "autoCoverAfterMinutes",
        "pauseAutoCoverDuringMedia",
        "discreetModeContext"
      ]),
      browser.storage.session.get(["discreetCoverActive", "discreetModeInitialized"])
    ]);
    enabled = preferences.discreetModeEnabled !== false;
    favoritePagesEnabled = preferences.coverFavoritePagesEnabled !== false;
    autoMuteEnabled = preferences.autoMuteOnBlur !== false;
    autoCoverAfterMinutes = [0, 1, 3, 5, 10, 15].includes(
      preferences.autoCoverAfterMinutes
    )
      ? preferences.autoCoverAfterMinutes
      : 15;
    pauseAutoCoverDuringMedia = preferences.pauseAutoCoverDuringMedia === true;
    context = ["both", "fullscreen", "windowed"].includes(preferences.discreetModeContext)
      ? preferences.discreetModeContext
      : "both";
    homeButtonCheckbox.checked = preferences.showHomeButton !== false;
    favoritePagesCheckbox.checked = favoritePagesEnabled;
    autoMuteCheckbox.checked = autoMuteEnabled;
    autoCoverTimeoutSelect.value = String(autoCoverAfterMinutes);
    pauseAutoCoverCheckbox.checked = pauseAutoCoverDuringMedia;
    if (session.discreetModeInitialized === true) {
      coverActive = enabled && session.discreetCoverActive === true;
    } else {
      coverActive = enabled;
      await browser.storage.session.set({
        discreetCoverActive: coverActive,
        discreetModeInitialized: true
      });
    }
    initialized = true;
    updateUI();
    bootCover?.remove();
  }

  function showInitializationError(error) {
    const message = `Could not initialize discreet mode: ${error.message}`;
    status.textContent = message;
    if (bootStatus) {
      bootStatus.textContent = message;
    }
  }

  dashboardPagePort.onMessage.addListener((message) => {
    if (message?.type === "joydash:cover-if-backgrounded") {
      coverWhenBackgrounded();
      return;
    }
    if (message?.type !== "joydash:fullscreen-state") {
      return;
    }
    isFullscreen = message.fullscreen === true;
    fullscreenStateKnown = true;
    updateUI();
  });

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local") {
      if (changes.discreetModeContext) {
        context = ["both", "fullscreen", "windowed"].includes(
          changes.discreetModeContext.newValue
        )
          ? changes.discreetModeContext.newValue
          : "both";
        if (initialized) {
          updateUI();
        }
      }
      if (changes.discreetModeEnabled && initialized) {
        enabled = changes.discreetModeEnabled.newValue !== false;
        if (!enabled) {
          coverActive = false;
        }
        updateUI();
      }
      if (changes.coverFavoritePagesEnabled && initialized) {
        favoritePagesEnabled = changes.coverFavoritePagesEnabled.newValue !== false;
        favoritePagesCheckbox.checked = favoritePagesEnabled;
      }
      if (changes.autoMuteOnBlur && initialized) {
        autoMuteEnabled = changes.autoMuteOnBlur.newValue !== false;
        autoMuteCheckbox.checked = autoMuteEnabled;
      }
      if (changes.autoCoverAfterMinutes && initialized) {
        const value = changes.autoCoverAfterMinutes.newValue;
        autoCoverAfterMinutes = [0, 1, 3, 5, 10, 15].includes(value)
          ? value
          : 15;
        autoCoverTimeoutSelect.value = String(autoCoverAfterMinutes);
      }
      if (changes.pauseAutoCoverDuringMedia && initialized) {
        pauseAutoCoverDuringMedia =
          changes.pauseAutoCoverDuringMedia.newValue === true;
        pauseAutoCoverCheckbox.checked = pauseAutoCoverDuringMedia;
      }
      return;
    }
    if (area !== "session" ||
        !changes.discreetCoverActive ||
        !initialized) {
      return;
    }
    const wasCovered = isCoverVisible();
    coverActive = enabled && changes.discreetCoverActive.newValue === true;
    updateUI();
    if (isCoverVisible() && !wasCovered) {
      cover.focus();
    } else if (!isCoverVisible() && wasCovered && enabled) {
      toggleButton.focus();
    }
  });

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
    dashboardPagePort.postMessage({ type: "joydash:activity" });
  };
  const reportMediaState = () => {
    const playing = [...document.querySelectorAll("video, audio")].some((media) =>
      !media.paused && !media.ended
    );
    dashboardPagePort.postMessage({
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
  reportMediaState();

  document.addEventListener("keydown", (event) => {
    if (!isCoverVisible()) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setCover(false).catch((error) => {
        status.textContent = `Could not reveal Joydash: ${error.message}`;
      });
    } else if (event.key === "Tab") {
      event.preventDefault();
      cover.focus();
    }
  });

  document.addEventListener("focusin", (event) => {
    if (isCoverVisible() && !event.composedPath().includes(cover)) {
      cover.focus();
    }
  });

  function coverWhenBackgrounded() {
    if (!initialized ||
        !enabled ||
        (context !== "both" && !fullscreenStateKnown) ||
        !isContextActive() ||
        coverActive) {
      return;
    }
    coverActive = true;
    updateUI();
    browser.storage.session.set({ discreetCoverActive: true }).catch((error) => {
      coverActive = false;
      updateUI();
      status.textContent = `Could not cover Joydash: ${error.message}`;
    });
  }

  window.addEventListener("blur", coverWhenBackgrounded);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      coverWhenBackgrounded();
    }
  });

  toggleButton.addEventListener("click", async () => {
    toggleButton.disabled = true;
    historyStatus.textContent = "";
    try {
      await setCover(true);
    } catch (error) {
      historyStatus.textContent = `Could not cover Joydash: ${error.message}`;
    } finally {
      toggleButton.disabled = false;
    }
  });

  enabledCheckbox.addEventListener("change", async () => {
    enabledCheckbox.disabled = true;
    try {
      await setEnabled(enabledCheckbox.checked);
    } catch (error) {
      enabledCheckbox.checked = enabled;
      historyStatus.textContent = `Could not update discreet mode: ${error.message}`;
    } finally {
      enabledCheckbox.disabled = false;
    }
  });

  favoritePagesCheckbox.addEventListener("change", async () => {
    favoritePagesCheckbox.disabled = true;
    try {
      await setFavoritePagesEnabled(favoritePagesCheckbox.checked);
    } catch (error) {
      favoritePagesCheckbox.checked = favoritePagesEnabled;
      historyStatus.textContent = `Could not update favorite-page cover setting: ${error.message}`;
    } finally {
      favoritePagesCheckbox.disabled = false;
    }
  });

  autoMuteCheckbox.addEventListener("change", async () => {
    autoMuteCheckbox.disabled = true;
    try {
      await setAutoMuteEnabled(autoMuteCheckbox.checked);
    } catch (error) {
      autoMuteCheckbox.checked = autoMuteEnabled;
      historyStatus.textContent = `Could not update automatic tab muting: ${error.message}`;
    } finally {
      autoMuteCheckbox.disabled = false;
    }
  });

  autoCoverTimeoutSelect.addEventListener("change", async () => {
    autoCoverTimeoutSelect.disabled = true;
    try {
      await setAutoCoverAfterMinutes(Number(autoCoverTimeoutSelect.value));
    } catch (error) {
      autoCoverTimeoutSelect.value = String(autoCoverAfterMinutes);
      historyStatus.textContent = `Could not update the inactivity timeout: ${error.message}`;
    } finally {
      autoCoverTimeoutSelect.disabled = false;
    }
  });

  pauseAutoCoverCheckbox.addEventListener("change", async () => {
    pauseAutoCoverCheckbox.disabled = true;
    try {
      await setPauseAutoCoverDuringMedia(pauseAutoCoverCheckbox.checked);
    } catch (error) {
      pauseAutoCoverCheckbox.checked = pauseAutoCoverDuringMedia;
      historyStatus.textContent = `Could not update the media inactivity setting: ${error.message}`;
    } finally {
      pauseAutoCoverCheckbox.disabled = false;
    }
  });

  contextSelect.addEventListener("change", async () => {
    contextSelect.disabled = true;
    try {
      await setContext(contextSelect.value);
    } catch (error) {
      contextSelect.value = context;
      historyStatus.textContent = `Could not update discreet mode scope: ${error.message}`;
    } finally {
      contextSelect.disabled = false;
    }
  });

  return {
    initialize,
    isInitialized: () => initialized,
    isCoverActive: () => coverActive,
    isCoverVisible,
    showInitializationError,
    setStatus: (message) => {
      status.textContent = message;
    }
  };
}
