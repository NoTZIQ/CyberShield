'use strict';

(() => {
  const id = name => document.getElementById(name);
  const { read, write, toast } = CyberWorkspace;
  const key = 'cybershield_preferences';
  id('export-settings').onclick = () => {
    const preferences = read('localStorage', key, {});
    const uri = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, preferences }, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = uri;
    anchor.download = 'cybershield-settings.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(uri), 1000);
  };
  id('import-settings').onchange = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 4096) throw new Error();
      const imported = JSON.parse(await file.text());
      const { theme, remember, motion } = imported.preferences;
      if (imported.version !== 1 || !['dark', 'light', 'system'].includes(theme) ||
          typeof remember !== 'boolean' || (motion !== undefined && typeof motion !== 'boolean')) throw new Error();
      id('theme').value = theme;
      id('remember-default').checked = remember;
      id('motion-default').checked = motion !== false;
      id('preferences').requestSubmit();
    } catch { toast('Choose a valid CyberShield settings export.'); }
  };
  id('clear-data').onclick = () => {
    if (!confirm('Clear CyberShield scan summaries, saved reports, chats, learning progress, and preferences?')) return;
    try {
      for (const storage of [localStorage, sessionStorage]) {
        for (const name of Object.keys(storage)) if (name.startsWith('cybershield_')) storage.removeItem(name);
      }
      if (!write('sessionStorage', 'cybershield_notice', 'CyberShield workspace data cleared.')) toast('Workspace data cleared.');
      else location.reload();
    } catch { toast('Browser storage could not be cleared.'); }
  };
  const message = read('sessionStorage', 'cybershield_notice', '');
  if (message) {
    try { sessionStorage.removeItem('cybershield_notice'); } catch {}
    toast(message);
  }
})();
