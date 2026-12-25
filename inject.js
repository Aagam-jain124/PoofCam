// Page world: swaps the real camera for the processed one.
(() => {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return;
  let assets;
  const getAssets = () => assets ||= new Promise((res) => {
    const on = (e) => { if (e.source === window && e.data?.poofcam === 'assets') { removeEventListener('message', on); res(e.data.out); } };
    addEventListener('message', on);
    postMessage({ poofcam: 'need-assets' }, location.origin);
  });
  let ticket = 0;
  window.__poofStore = (req) => new Promise((res) => {
    const id = ++ticket, on = (e) => { if (e.source === window && e.data?.poofcam === 'stored' && e.data.id === id) { removeEventListener('message', on); res(e.data.reply); } };
    addEventListener('message', on);
    postMessage({ poofcam: 'store', id, req }, location.origin);
  });
  const real = md.getUserMedia.bind(md);
  md.getUserMedia = async (constraints) => {
    const stream = await real(constraints);
    if (!constraints?.video) return stream;
    try {
      const out = window.Poofcam.process(stream.getVideoTracks()[0], getAssets);
      window.PoofcamUI.mount();
      return new MediaStream([out, ...stream.getAudioTracks()]);
    } catch (err) { console.warn('[Poofcam] using the plain camera:', err); return stream; }
  };
})();
