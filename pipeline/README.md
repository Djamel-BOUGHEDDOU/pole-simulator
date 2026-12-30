# Map pipeline

Turns open data into `web/campus.js` and `web/town.js`. Run everything from this folder.

```bash
pip install -r requirements.txt
# elevation tile, 29 MB, not committed
curl -o cop.tif https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N36_00_E002_00_DEM/Copernicus_DSM_COG_10_N36_00_E002_00_DEM.tif

python extract.py        # osm/m.osm -> campus.json (footprints, roads, walking graph)
python terrain.py        # campus.json + cop.tif + NDVI -> ../web/campus.js
python walls.py         # residence walls and gates, low walls between schools, in ../web/campus.js, once after terrain.py
python town.py           # osm2/ + cop.tif + Sentinel image -> ../web/town.js
```

`sentinel_ndvi.py` and `sentinel_wide.py` refresh the satellite inputs in `sat/`. Only needed for a newer image.

## Measured heights

`ride_heights.csv` holds heights measured by bike with a barometer (x, z, height in metres). `ride.py` turns them into a correction that `terrain.py` and `town.py` add to the satellite heights. It fades out away from the ridden roads. The file has positions and heights only: never commit raw .fit or .gpx files, they contain times and heart rate.

Check the fit with `python ride.py`.

Coordinates: origin 36.6891 N, 2.8661 E. x = east, z = south. 1 unit = 2 m horizontally; heights are metres above 112 m, times 0.8.
