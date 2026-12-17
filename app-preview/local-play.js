// Local-only player state for the standalone app preview.
window.NWContent = {
  account: 'local',
  async access() { return {ok:true}; },
  async start() { return true; },
  rankingCredentials() { return {}; }
};
