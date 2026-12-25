const FILES = { wasm: 'lib/vision_wasm_internal.wasm', person: 'lib/person.tflite', face: 'lib/face.tflite', hand: 'lib/hand.task' };
const getAssets = async () => Object.fromEntries(await Promise.all(Object.entries(FILES).map(async ([k, p]) => [k, await (await fetch(p)).arrayBuffer()])));
window.__poofStore = (req) => chrome.runtime.sendMessage({ poofcam: req });
navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } }).then((s) => {
  document.getElementById('v').srcObject = new MediaStream([Poofcam.process(s.getVideoTracks()[0], getAssets)]);
  PoofcamUI.mount();
  document.getElementById('msg').textContent = '';
}).catch((e) => { document.getElementById('msg').textContent = 'Camera unavailable: ' + e.message; });
