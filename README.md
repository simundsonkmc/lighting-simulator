# Portrait lighting simulator

Place up to three lights around a person, indoors or outdoors, and see what your camera would capture, bokeh included. It runs in the browser with nothing to install.

**[Open the simulator](https://simundsonkmc.github.io/lighting-simulator/)**

![Five of the built-in setups: Rembrandt, clamshell, evening with string lights, an overcast park, and night](preview.jpg)

![The whole page: the photo, the overhead diagram, the 3D set, each light on its own, and the lighting readout](docs/page.jpg)

## What you see

- **The photo**, with real depth of field, a light meter and the exposure settings
- **An overhead diagram:** drag the lights, camera, sun or subject
- **The set in 3D:** drag to look around, or drag a light to raise or lower it
- **Each light alone**, so you can see what every light adds
- **A readout** that names the lighting pattern and gives the contrast across the face, the depth in focus and the size of the bokeh

Everything else is in five menus.

## The menus

[Setups](#setups) · [Lights](#lights) · [Place and daylight](#place-and-daylight) · [Camera](#camera) · [Person and pose](#person-and-pose)

### Setups

Start from one of 25 ready-made looks, then change anything you like. They cover the classic patterns (loop, Rembrandt, butterfly, clamshell, split), studio looks such as high key and low key, window light, and outdoor scenes from midday sun to night. Filter them by headshot, full body, outdoors or natural light only, and save your own looks beside them.

**Use it to** learn what each named pattern looks like and where its lights go.

<img src="docs/menu-setups.jpg" width="640" alt="The Setups menu, with 25 looks as thumbnails, filters along the top and a Save this look button">

### Lights

Place up to three lights. Each can be a flash, an LED or a reflector, with its own power, direction, distance, height and aim. Flashes and LEDs also take modifiers, colour gels and a grid.

**Use it to** see how moving a light or changing its modifier reshapes the shadows, build a key, fill and rim setup, or keep light off the background.

<img src="docs/menu-lights.jpg" width="640" alt="The Lights menu, with controls for light A: kind, flash unit, modifier, power, direction, distance, height, gel, aim and grid">

![One light in front, at 45 degrees and at the side, then two rim lights](docs/result-lights.jpg)
*One light in front, at 45° and at the side, then two rim lights.*

### Place and daylight

Shoot outdoors in summer, fall or snow, or indoors in a room or against a paper backdrop. Pick the daylight (midday, golden hour, overcast, open shade, blue hour or night), or window light, room lamps or a blacked-out studio indoors. Then move the sun or window, set how far away the background is, and turn on string lights.

**Use it to** plan which way to face someone, balance flash with daylight, or see how background distance changes the blur.

<img src="docs/menu-place.jpg" width="640" alt="The Place and daylight menu, with outdoors or indoors, daylight, sun direction and height, season, tree distance and string lights">

![The same person in open shade, at golden hour, by a window and in a room with fairy lights](docs/result-place.jpg)
*Open shade, golden hour, window light and an evening room with fairy lights.*

### Camera

Set the framing, lens (24 to 200 mm), aperture (f/1.2 to f/16), shutter, ISO or exposure compensation, white balance, sensor size and camera position. There are also ND filters, high-speed sync, highlight warnings, and a choice of aperture blades, which changes the shape of the bokeh.

**Use it to** compare lenses at the same framing, find an aperture that keeps both eyes sharp, or darken a bright sky behind a flash.

<img src="docs/menu-camera.jpg" width="640" alt="The Camera menu, with framing, lens, aperture, shutter, exposure compensation, white balance, distance, height, blades, sensor and ND filter">

![The same headshot at f/1.4, f/2.8 and f/5.6 on an 85 mm lens, then at f/1.4 on a 35 mm lens](docs/result-camera.jpg)
*85 mm at f/1.4, f/2.8 and f/5.6, then 35 mm at f/1.4 from closer in.*

### Person and pose

Choose from eight people: three women, three men and two androgynous builds. Give any of them any skin tone on the ten-step Monk scale, then fine-tune it and set the undertone. There are 13 headshot and full-body poses that work for everyone, plus sliders for body turn, face turn, head tilt and chin. You can keep your person while you try other setups.

**Use it to** practise lighting and metering for different skin tones, or try a pose before the shoot.

<img src="docs/menu-person.jpg" width="640" alt="The Person and pose menu, with eight people, ten skin tones, fine-tune and undertone sliders, and headshot and full-body poses">

![Five people in five skin tones under the same light](docs/result-person.jpg)
*Five people and five skin tones under the same light.*

## Saving and starting over

**Undo** steps back, **Reset** returns to the first setup, and **Copy setup notes** gives you the lighting plan as text to take to the shoot. Saved looks stay in your own browser.

## Accuracy

Light levels come from typical flash and LED figures. Treat them as a starting point, not a replacement for a light meter.

## Running it yourself

There is no build step. Serve the folder with any web server and open `index.html`. The `tools` folder holds the scripts that made the people, the thumbnails and the pictures in this README; the page does not need it.

## Credits

The people, hair and clothes are from [MakeHuman](http://www.makehumancommunity.org) (CC0). Skin tones follow the [Monk Skin Tone Scale](https://en.wikipedia.org/wiki/Monk_Skin_Tone_Scale) by Dr. Ellis Monk (CC BY 4.0). The lighting and posing guides used are listed at the bottom of the page.
