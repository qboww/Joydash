export default function DashboardHeader() {
  return (
    <header className="dashboard-header">
      <h1 id="dashboard-title" className="dashboard-title">Joydash</h1>
      <div className="history-actions" role="group" aria-label="Dashboard controls">
        <button id="toggle-discreet-mode" className="text-button" type="button" aria-pressed="false" hidden>
          Cover Joydash
        </button>
        <button id="toggle-continue-section" className="text-button" type="button" aria-expanded="true">
          Hide previews
        </button>
        <button id="load-previews" className="text-button preview-load-button" type="button">
          Load previews
        </button>
        <div className="bookmark-actions">
          <button
            id="enable-automatic-previews"
            className="text-button"
            type="button"
            title="Grants Joydash optional access to all websites so it can show the Home button and cover favorite pages; preview requests remain limited to your selected bookmark folder."
          >
            Allow all sites
          </button>
          <label className="folder-picker">
            <select id="bookmark-folder" aria-label="Choose a Firefox folder" disabled>
              <option>Loading folders...</option>
            </select>
          </label>
        </div>
        <details id="dashboard-settings" className="dashboard-settings">
          <summary aria-label="Dashboard settings" title="Dashboard settings">
            <img className="ui-icon" src="icons/ui/settings.svg" alt="" />
          </summary>
          <div className="dashboard-settings-popover">
            <label>
              <input id="show-home-button" type="checkbox" defaultChecked />
              <span>Show floating Home button</span>
            </label>
            <p className="dashboard-settings-description">
              Allow all sites enables the F11 Home button and favorite-page covers. Reload already-open favorite tabs after granting access.
            </p>
            <details id="discreet-mode-settings" className="discreet-mode-settings">
              <summary className="text-button">Discreet settings</summary>
              <div className="discreet-mode-popover">
                <label>
                  <input id="discreet-mode-enabled" type="checkbox" defaultChecked />
                  <span>Enable discreet mode</span>
                </label>
                <label>
                  <input id="cover-favorite-pages-enabled" type="checkbox" defaultChecked />
                  <span>Cover favorite website pages too</span>
                </label>
                <label>
                  <input id="auto-mute-background-tabs" type="checkbox" defaultChecked />
                  <span>Mute tabs while Firefox is in the background</span>
                </label>
                <label className="discreet-mode-context-picker">
                  <span>Auto-cover after inactivity</span>
                  <select id="auto-cover-after-minutes" defaultValue="15">
                    <option value="0">Off</option>
                    <option value="1">1 minute</option>
                    <option value="3">3 minutes</option>
                    <option value="5">5 minutes</option>
                    <option value="10">10 minutes</option>
                    <option value="15">15 minutes</option>
                  </select>
                </label>
                <label>
                  <input id="pause-auto-cover-during-media" type="checkbox" />
                  <span>Pause auto-cover while a video or audio is playing</span>
                </label>
                <label className="discreet-mode-context-picker">
                  <span>Apply discreet mode in</span>
                  <select id="discreet-mode-context">
                    <option value="both">Both modes</option>
                    <option value="fullscreen">F11 full-screen only</option>
                    <option value="windowed">Windowed mode only</option>
                  </select>
                </label>
              </div>
            </details>
            <button
              id="manage-dashboard-sections"
              className="text-button button-with-icon"
              type="button"
              aria-expanded="false"
              aria-controls="dashboard-section-arranger"
            >
              <img className="ui-icon" src="icons/ui/edit-pencil.svg" alt="" />
              <span>Arrange sections</span>
            </button>
            <button id="clear-previews" className="text-button button-with-icon" type="button">
              <img className="ui-icon" src="icons/ui/trash-can.svg" alt="" />
              <span>Clear saved art</span>
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}
