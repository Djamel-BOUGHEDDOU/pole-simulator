# Places

One folder for each building. The game and the server find the folders by themselves, so adding or changing one never touches a file that somebody else is working on.

```
places/
  sidi-abdellah/             a campus
    enscs/                   a building
      place.json             its name, its doors, who built it, the size of its room
      door.js                the front: what you see from outside
      inside.js              the room behind the door, once somebody builds it
      outside.js             for a building with its own shape, like the Library
      near.js                fine detail, loaded only for people who are close
    _shared/                 fronts that several buildings use
```

Only `place.json` is required. Without an `inside.js`, the door leads to an empty hall with the banner "Waiting for the community".

## Build the inside of a building

You need photos and three measurements: the width of the hall, its depth and its height. See [From real to game](../docs/REAL_TO_GAME.md).

**1. Say how large it is and what stands in it**, in `place.json`:

```json
{
  "name": "ENSCS",
  "doors": ["cyber"],
  "builders": ["your-login"],
  "room": { "w": 14, "d": 20, "h": 5, "solids": [[-3, -2, 4, 1.2, 1], [3, -2, 4, 1.2, 1]] }
}
```

- `w`, `d`, `h`: width, depth and height. A person is about 2.2 high here, so **1.25 per real metre** looks right. A hall of 11 m by 16 m is 14 by 20. The most is 80.
- `solids`: what nobody walks through, each `[x, z, width, depth, height]` from the centre of the room. `x` is right, `z` is towards the door. The server uses them too.
- The door is in the middle of the wall at `z = d / 2`. Keep the 4 units in front of it free.

**2. Draw it**, in `inside.js`. Floor, walls, ceiling and the way out are there already:

```js
/** The entrance hall of ENSCS, from photos of March 2027. */
export default ({ T, group, part, merge, box, room, text, tex, flat }) => {
  // the two counters, exactly where the server knows them
  const L = room.solids.map(([x, z, w, d, h]) => part(box(w, h, d), '#7a4fd6', x, h / 2, z));
  const counters = new T.Mesh(merge(L), new T.MeshLambertMaterial({ vertexColors: true }));
  counters.castShadow = counters.receiveShadow = true;
  // a sign on the far wall
  const sign = tex(512, 128, g => {
    g.fillStyle = '#151b33'; g.fillRect(0, 0, 512, 128);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    text(g, 'Welcome', 256, 64, 54, '#e6d6a2', 480);
  }, 1);
  group.add(counters, flat(8, 2, sign, 0, 3, -room.d / 2 + 0.06));
};
```

| You get | It is |
|---|---|
| `T` | Three.js r128 |
| `group` | Put everything in here. `0, 0, 0` is the middle of the floor |
| `room`, `name`, `colour` | From `place.json` and the building |
| `box(w, h, d)` | A box shape |
| `part(shape, colour, x, y, z)`, `merge([...])` | Many coloured parts in one object. Fast on phones: use it for everything plain |
| `tex(width, height, g => …, 1)` | A picture drawn with canvas |
| `flat(w, h, picture, x, y, z, turn)` | A picture on a wall |
| `text(g, words, x, y, size, colour, most)` | Text in the game's font, Arabic too |

**3. Look at it.** `pnpm online`, walk to the door, press **Enter**. Mistakes in `place.json` stop the server with a clear message.

**4. Limits, so that a cheap phone can follow:** 20 objects after merging, 30 000 triangles, 4 pictures of 1024 pixels at most.

## Open a restaurant

A restaurant is one file and no code. Make a folder with only a `restaurant.json` in it. The shop, the room, the terrace, the cook, the waiter and the orders come from the same code for all of them:

```json
{
  "name": "Lookmah",
  "kind": "Pastry",
  "color": "#f48fb1",
  "at": [-111, 69],
  "facing": 105,
  "tables": 4,
  "menu": [
    { "name": "Millefeuille", "price": 50, "look": "slice" },
    { "name": "Cake", "price": 600, "look": "cake" }
  ]
}
```

- `at`: the middle of the shop, `[x, z]` in units, not metres. `facing`: where the door looks, in degrees: 0 south, 90 east, 180 north, 270 west. The terrace lies in front of the door.
- `tables`: 1 to 8, four chairs each. The ground it takes is 10.2 wide. From the back wall to the end of the terrace it is 13.3 long with 1 or 2 tables, and 5.2 more for every 2 tables after that.
- `menu`: 1 to 8 dishes, prices in DA. `look` is the model on the plate: `slice`, `cake`, `drink`, `tea`, `peanuts`, `mint`, `sweets`, `beans`, `skewer` or `rice`. Names can be in Arabic.
- `style`, if you want: `shop` (a pastry shop with an awning, used when you write nothing), `simple` (a plain restaurant with white chairs) or `tent` (a tent of the desert, sand and low seats).
- `staff`, if you want: how the cook and the waiter look, `{ "skin": "#543524", "top": "#f4efe2", "cap": "#f4efe2" }`. Leave out what you do not want to choose.
- A new kind of food needs three things: a name in `DISH_LOOKS` (`packages/shared/src/sim/restaurant.ts`), a line in `DISHES` (`packages/content/src/restaurant.ts`) and a model in `apps/client/src/render/dishes.ts`. After that every restaurant can sell it.
- `pnpm test` refuses a place on a road, on something that stands there, or on steep ground, and says where. Mistakes in the file stop the server with a clear message.
- If it does not exist in reality, write it in `docs/unknowns.md`.

## Change how a building looks from outside

`door.js` draws the front: `(kit, door, group, building) => distance`. `+z` points away from the wall, and the number is how far from the wall people stand. The five schools share one front in `_shared/`. To give yours its own, write it in your folder instead of calling the shared one.

`outside.js` draws whatever else belongs to the building, once, when the game starts. The tools it can use are listed as `KIT` in `apps/client/src/game.js`.

`near.js` is for everything that is only worth seeing from close: a model, photo textures, railings, posters. It is downloaded when a player is within 120 m of the main door, and given back when they are 160 m away, so the first download stays small however many buildings have one. Seen from further away, the building is what `outside.js` and `door.js` draw, so keep its shape there.

```js
/** The notice boards beside the entrance, from photos of March 2027. */
export default ({ T, group, part, merge, bx }) => {
  const boards = [-4, 4].map(x => part(bx(2.4, 1.6, 0.1), '#2f5d8c', x, 1.6, 1));
  group.add(new T.Mesh(merge(boards), new T.MeshLambertMaterial({ vertexColors: true })));
};
```

- Put everything in `group`, never in `sc`: only what is in the group is given back. `0, 0, 0` is the ground in front of the main door, `+x` is east and `+z` south. A building without a door says where with `"at": [x, z]` in `place.json`.
- Nobody bumps into it. What people should walk around belongs in `outside.js`, so that the server knows it too.
- At most 500 KB for a picture and 1 MB for a model.

The footprint, the position and the number of floors come from the map, not from here: see [pipeline/](../pipeline/README.md).

## Another campus

This part is not finished, and we would love to do it with you. Today:

- `places/<campus>/` already works as a folder.
- The map, the heights and the doors exist for Sidi Abdellah only. `pipeline/` makes them from OpenStreetMap and Copernicus, which cover every campus in the world, but several values are still written for this one.
- Still to design: how players travel from one campus to another.

Open an issue with the name of your campus before you start.
