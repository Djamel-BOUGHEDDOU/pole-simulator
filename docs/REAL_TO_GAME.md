# From real to game

How a real place becomes a place in the game, and how to do it for yours. The rule behind all of it: **real things come from measurements and photos, and what we do not know, we say.**

```
  outside the repository               a script, in the repository         in the game
┌──────────────────────────┐        ┌──────────────────────────────┐    ┌──────────────────┐
│ your photos and videos   │──────▶ │ tools/textures/make.py       │──▶ │ assets/textures/ │  materials
│ your measurements        │──────▶ │ places/…/place.json          │──▶ │ rooms, sizes     │  dimensions
│ OpenStreetMap            │──────▶ │ pipeline/extract.py          │──▶ │                  │
│ elevation and satellite  │──────▶ │ pipeline/terrain.py, town.py │──▶ │ packages/map/    │  shapes, heights
│ heights measured by bike │──────▶ │ pipeline/ride.py             │──▶ │                  │
└──────────────────────────┘        └──────────────────────────────┘    └──────────────────┘
```

**The originals never enter the repository.** They are large, and they can show faces, licence plates and where somebody was. Only the script and its small result are committed. The script is what makes it honest: anybody with the same photo can make the same texture again, and see how it was done.

## 1. Where the originals live

Next to the repository, not inside it:

```
campus/
  pole-simulator/        the repository
  campus-photos/         yours, never committed
    exteriors/  interiors/  ground/
    notes.txt            measurements, dates, what a photo does not show
```

To let others use your originals, share a link in the issue, after checking every photo for faces, plates and names.

## 2. Take the pictures

Two kinds, and both are needed. The details and the list of what is missing are in [PHOTOS.md](PHOTOS.md).

| Kind | For | How |
|---|---|---|
| **Texture** | The material itself: tiles, plaster, stone | Straight in front, 2 to 4 m away, one material fills the picture, cloudy or in the shade |
| **Reference** | Shape and proportions | The whole wall from the front, then both corners at 45 degrees |

- 1x lens, never the wide one. No filter, no flash. Send the original file: WhatsApp destroys it.
- **Ask first** at entrances, guard posts and inside. Never photograph people.

**From a video.** Walk slowly, then take still pictures out of it. They are less sharp than photos, so use them as reference, rarely as texture:

```bash
ffmpeg -i walk.mp4 -vf fps=2 -q:v 2 campus-photos/interiors/hall_%03d.jpg
```

## 3. Measure

A photo gives colours, not sizes. One known length in it gives all the others.

- **Best:** a tape measure, or the laser of a friend in civil engineering. Width, depth and height of the room, width of the door.
- **Good:** an A4 sheet on the wall in one photo. It is 21 × 29.7 cm.
- **Fine:** count floor tiles and measure one. Count steps and measure one. Or paces, and say so.
- **Outside:** lengths can be read from OpenStreetMap. Do not trace Google Maps or Google Earth: looking is allowed, copying is not.

Write it down with how you measured: `hall width 11.2 m, tape` or `about 11 m, paces`.

**From metres to the game:** outside, divide by 2 (1 unit is 2 m). Inside a room, multiply by 1.25, because people are drawn larger than the map.

## 4. From a photo to a texture

`tools/textures/make.py` does this. Its first result is the stone in front of ENSIA, in `assets/textures/promenade/`.

| Step | Why | In the script |
|---|---|---|
| 1. Flatten | A photo of the ground is seen at an angle. The row of the horizon, the height of the eyes and the focal length give the distance of every pixel, so the ground can be seen from straight above, in metres | `flatten` |
| 2. Even the light | One side is brighter. Dividing by a very blurred copy leaves the material without the sun | `even` |
| 3. Repeat without a seam | A texture is laid side by side. The script cuts along the line where both edges look most alike, so no stone is cut in half | `wrap` |
| 4. Save small | WebP, 512 or 1024 pixels, usually below 100 KB | the last lines |
| 5. Say where it comes from | `meta.json`: what it shows, **how many metres it covers**, the name of the photo, the author | the last lines |

To add a surface, write one line in `SURFACES`:

```python
'enscs-floor': dict(
    photo='enscs_int_floor_tex_01.jpg',
    horizon=2000,    # the row in the photo that is as high as your eyes
    f=2780,          # focal length in pixels = long side x 25 / 36 x zoom, from the photo's own data
    near=1.2,        # metres from your feet to the near edge of the piece you want
    left=-0.8,       # metres to its left edge, 0 is the middle of the photo
    size=1.6,        # metres that repeat. Best: a whole number of tiles
    pixels=512, shows='Floor of the ENSCS hall'),
```

```bash
pip install numpy pillow
python tools/textures/make.py ../campus-photos/interiors
```

It makes every surface of the list again, so it needs all their photos. To make only yours, keep only your line while you work.

**A wall photographed straight from the front** does not need step 1. Crop it to a whole number of tiles or blocks in any program, then use `even` and `wrap`.

**Check it before you show it:**

- Laid 4 × 4, does the eye find the seam, or one stone that comes back?
- In the game next to the photo, from the same place: same size, same colour?
- No face, no plate, no name, no phone number.

`pipeline` and `tools` remove the photo's own data (place, time, phone) because only the pixels are saved.

## 5. From open data to the map

This part made the whole campus, and works for any place on earth. Commands: [pipeline/README.md](../pipeline/README.md).

| Source | Gives | Precision | Licence |
|---|---|---|---|
| OpenStreetMap | Outline of buildings, roads, paths, trees | About 1 m where somebody mapped well | ODbL |
| Copernicus DEM | Height of the ground every 30 m | A few metres. Blurs terraces and stairs | Free, with credit |
| Sentinel-2 satellite | Where it is green, the colour of the land around | 10 m a pixel. Too coarse for any texture | Free, with credit |
| Barometer of a bike computer | Real heights of the roads | Better than 1 m between two points | Our own |

1. **Shapes.** `extract.py` reads the outlines and turns degrees into metres from one origin, 36.6891 N, 2.8661 E.
2. **Heights.** `terrain.py` starts from the satellite, adds the correction from the ride, then cuts terraces, stairs and walls, because 30 m between two points cannot show them.
3. **Colours of the ground.** Sentinel's red and near infrared say where plants grow. The game paints grass there.
4. **Walls for the server.** `tools/map/export.py` takes every obstacle out of the running map, so that the server and the phones agree on where the walls are.

**Is your building missing or wrong?** Correct it on [openstreetmap.org](https://www.openstreetmap.org) first. Everybody profits, not only this game.

**Never** use images from Google Maps, Google Earth, Esri or a website, not even as a small texture. Their licence forbids it.

## 6. From pictures to a shape

There is no automatic 3D scan in the game, on purpose: a scan has millions of triangles, and a cheap phone draws a few hundred thousand for everything. Buildings are modelled in code, from simple parts, in the proportions of the photo. The Library is one short file: [places/sidi-abdellah/library/outside.js](../places/sidi-abdellah/library/outside.js).

1. Put the reference photo next to the game.
2. Count: floors, windows in a row, columns. Counting is exact where guessing is not.
3. Build the large shape first, then only what you notice from 20 m.
4. Put small detail in the texture, not in the shape.
5. Compare from the same viewpoint, and correct.

A scan is still useful **as a ruler**: measure in it, then model by hand.

## 7. Say what you do not know

Whatever no photo and no measurement shows goes into [unknowns.md](unknowns.md), in one line. A plain wall with an honest note is worth more than a beautiful invention: the next person knows exactly which photo to bring.
