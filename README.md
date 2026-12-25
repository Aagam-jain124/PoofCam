# Poofcam

Live camera effects for video calls, controlled with your hands. Snap your fingers and turn to dust, raise your palms and grow wings, or disappear and leave the room behind.

Poofcam is a Manifest V3 browser extension. All video processing happens on your own computer.

## Features

- **46 effects**: 13 vanishing acts, 13 powers, 9 worlds and looks, and 11 comedy effects
- **Combine up to 4 effects**, such as clones with shields or a tiny head in front of a temple
- **Ravana**: ten crowned heads, yours plus nine copies
- **Meme pop-up**: call someone over with your hand and one of your pictures appears beside your head
- **Styles**: many effects have alternative colours or versions
- **Hand gestures** with a live hold-to-trigger indicator, and you can teach your own poses
- **Calibration** for your room, face, effect fit and gesture timing
- **Everyday tools**: blur, backdrop, spotlight, low-light fix, soft focus, auto frame, hide face, name tag, be right back
- **Timers**: start an effect after a delay, or have it stop by itself
- **Background rebuilding**: fills in the wall behind you from the rest of the room
- **Exposure matching**: the saved room follows your camera's brightness and colour changes
- **Frosted-glass control bar** with SVG icons; only you see it
- **No server and no account**: models are bundled, and no video is uploaded. The only outside connection is to Pinterest, and only when you load a board

## Install

1. Download or clone this repository.
2. Open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the folder that contains `manifest.json`.

Built for desktop Chrome. Other Chromium browsers may work but have not been tested. Phones and desktop meeting apps are not supported.

## Use

- **Try it first:** click the Poofcam toolbar icon to open the studio page.
- **In a call:** open or reload your meeting page and turn the camera on.
- Click an effect to start it, and click again to stop.
- Pick several powers, worlds or comedy effects to combine them (up to 4). A vanishing act runs on its own and clears the stack.
- Active effects appear as chips under the grid. Click a chip to change its style; **Clear all** removes the stack.
- Press `Alt+H` to hide or show the bar. The **?** button lists every gesture.
- For the cleanest vanish, press **Scan room**, step out of view and wait for "Room saved".

The extension is set to run on Google Meet, Zoom (web), Microsoft Teams (web), Discord, Jitsi Meet, Whereby, webcamtests.com and localhost. Edit `matches` in `manifest.json` to change this.

## Timers

The two buttons under the effects cycle through their settings.

- **Start now / Start in 3, 5 or 10s**: waits before an effect begins. Press the effect again, or its chip, to cancel.
- **Stay on / Stop after 5, 10, 30 or 60s**: turns each effect off by itself. The chip shows the time left.

Timers apply to effects started by clicking or by gesture, not to tools or the meme pop-up.

## Camera exposure

Webcams adjust brightness and colour by themselves, often a lot when you move out of the picture. Poofcam compares the wall you are not covering with the saved room, and adjusts the saved room to match before showing it. This handles overall changes, not a light that changes only one part of the room.

Some webcams also let a page lock exposure. If yours does, **Lock camera exposure** appears under the sliders button. If the button is not there, the camera or browser does not allow it.

## Meme pop-up

1. Press the picture button on the bar.
2. Add memes in either way:
   - **Choose a folder** or **Add pictures** from your device.
   - Paste a link to a **public** Pinterest board, a board section or a profile and press **Load board**. A board includes its sections, and a profile includes all its public boards, up to 500 pictures. The panel says how many loaded. Secret boards and `pin.it` short links do not work.
3. Turn gestures on. Curl your fingers in twice, as if calling someone over. The next meme shows beside your head for 5 seconds. You can also click a picture in the panel.

**Shows on my right / left** picks the side. Writing on a meme looks mirrored in your own preview, but other people see it the right way round. Up to 500 pictures are kept in the extension on your computer. Animated GIFs and video pins show as a still picture. Loading a board replaces the pictures you had; **Add pictures** adds to them.

The extension asks for access to `pinterest.com` and `i.pinimg.com` so that it can read a board. To get more than the newest 25 pins it uses the same requests the Pinterest website makes. These are not an official interface: Pinterest can change them, and its terms limit automated collection, so load your own boards and do it sparingly. If the full list fails, the newest 25 load from the board's public feed. Use only pictures you are happy for everyone in the call to see.

## Calibrate

Press the sliders button on the bar.

1. **Room**: step out of view so the empty room can be saved.
2. **Face**: sit as you normally do and look at the camera. Head effects use this position if your face is briefly lost.
3. **Hands**: press **Teach mine** next to a pose in the gesture list. Your version is then recognised first. This works for one-hand poses, comedy effects and Ravana.

The sliders adjust effect size, effect height, how tight your outline is and how long a gesture must be held. The face position is not kept after a page reload; the other settings are.

## Comedy effects

These have no built-in gesture. Click them, or record your own pose.

| Effect | Styles |
| --- | --- |
| Big head | Big, Huge, Wobbly |
| Tiny head | Small, Tiny |
| Googly eyes | Classic, Giant, Three eyes |
| Disguise | Professor, Pirate, Party |
| Clown | Red nose, Full clown |
| Veggie face | Potato, Tomato, Watermelon |
| Dizzy | Stars, Chicks, Question marks |
| Steaming mad | Angry, Furious |
| Cry river | Sad, Fountain |
| Animal ears | Cat, Bunny, Little devil |
| Money rain | Notes, Tomatoes, Confetti |

## Styles for other effects

| Effect | Styles |
| --- | --- |
| Power up | Gold, Blue, Green, Purple |
| Laser eyes | Red, Blue, Green, Purple |
| Fire hands | Orange, Blue, Green, Purple |
| Dragon | Jade, Ember, Royal, Shadow |
| Wings | Angel, Raven, Phoenix, Fairy |
| Echo trail | Rainbow, Ice, Fire, Ghost |
| Lightning | Blue, Red, Gold, Violet |
| Energy orb | Blue, Crimson, Emerald, Violet |
| Rune shields | Teal, Violet, Gold, Ruby |
| Clones | Five, Three, Army, Rainbow |
| Ravana | Crowned, Moustached, No crowns |
| Galaxy body | Nebula, Sunset, Aurora, Rose |
| Hologram | Cyan, Magenta, Green, Amber |
| Neon | Cycle, Pink, Lime, Cyan |

## Tools

On the **Tools** tab: Blur background, Backdrop (or your own picture), Spotlight, Low-light fix, Soft focus, Auto frame, Hide face, Name tag, Be right back. Tools have no gestures, so they cannot switch by accident.

## Gestures

Hold a pose for about a second. Let go, then repeat it to turn the effect off. Snap, swipe, clap and calling someone over (the meme pop-up) trigger immediately.

### Vanish

| Effect | Gesture |
| --- | --- |
| Disperse | Snap your fingers |
| Teleport | Index and middle together |
| Vortex | OK with both hands |
| Melt | Two thumbs down |
| Portal | OK sign |
| Lightning dash | Point to your right |
| Crows | Swipe an open hand sideways |
| Butterflies | Heart with both hands |
| Shatter | Clap |
| Burn | Rock horns with both hands |
| Sand | Point down |
| Ink | Thumbs down |
| Log swap | Little finger only |

### Powers

| Effect | Gesture |
| --- | --- |
| Power up | Two fists |
| Laser eyes | Finger gun (L shape) |
| Fire hands | Two thumbs up |
| Dragon | Thumb, index and little finger |
| Wings | Both hands open, spread |
| Echo trail | V sign with both hands |
| Lightning | One index finger up |
| Energy orb | One fist |
| Rune shields | Open hand, fingers spread |
| Clones | V sign |
| Ravana | Click, or teach your own pose |
| Armour | Thumbs up |
| Crimson eyes | Cover one eye with an open hand |

### Worlds

| Effect | Gesture |
| --- | --- |
| Galaxy body | Thumb and little finger |
| Invisibility | Index finger on your lips |
| Hologram | Split between middle and ring fingers |
| Black hole | Cross index and middle fingers |
| Deep freeze | Index, middle and ring fingers |
| Crimson gate | Both index fingers up |
| Time stop | Two L shapes (photo frame) |
| Neon | Index and little finger |
| Data storm | Point to your left |

## How it works

1. A page script wraps `getUserMedia`, so the meeting site receives the processed video track.
2. MediaPipe models find your outline, face and hands.
3. Areas not covered by you are remembered as the background. Parts never seen are estimated with a PatchMatch-style fill.
4. Effects are drawn with Canvas 2D and WebGL2 shaders.

| File | Purpose |
| --- | --- |
| `inject.js` | Camera hook |
| `bridge.js` | Loads bundled models into the page |
| `engine.js` | Video pipeline and Canvas effects |
| `fun.js` | Ravana, comedy effects and style names |
| `memes.js` | Meme pop-up |
| `background.js` | Meme storage and Pinterest boards |
| `shaders.js` | WebGL2 effects |
| `gestures.js` | Gesture recognition |
| `inpaint.js` | Background fill |
| `ui.js`, `icons.js` | Control bar and icons |
| `studio.html` | Standalone test page |

There is no build step. Edit a file, reload the extension, then reload the page.

## Known limitations

- Testing so far used video frames as a fake camera and, for snap, swipe and clap, simulated hand positions. It has not been verified in a live call.
- Loading whole boards has been tested against a stand-in, not Pinterest itself. Choosing a folder always works offline.
- The call-over gesture has only been tested with simulated hands.
- Exposure matching was tested with a recorded clip that changes brightness, not a live webcam. The exposure lock has not been tried on a camera that supports it.
- Some poses are misread or missed, crossed fingers in particular. Face your palm to the camera in good light.
- The filled-in background is an estimate until the room has been seen. Keep the camera still.
- Performance has not been measured on real hardware. Shader effects and stacks of several effects may be slow on older machines.
- Tiny head leaves a faint patch on the wall until you have scanned the room.
- Meeting sites change often and may break the camera hook.

## Responsible use

Use effects only where the other people would be happy to see them. Do not use them to mislead anyone about attendance, identity or what is happening, for example in classes, exams or interviews.

## Credits

Tracking uses [MediaPipe](https://github.com/google-ai-edge/mediapipe) by Google, licensed under Apache 2.0 (see `lib/MEDIAPIPE-LICENSE.txt`). Changes made to the bundled files:

- Input-scaling metadata was added to the model files.
- The hand palm and landmark models were repackaged as `hand.task`.
- `vision.js` wraps the library bundle and has its usage-logging request removed.
