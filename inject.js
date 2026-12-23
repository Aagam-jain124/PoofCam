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
