import {PARK_SURVEYS} from './park-catalog.generated.mjs';
import {FIELD_SURVEYS} from './ten-world-surveys.mjs';
// Generated from the archived WGS84 national trail surveys by bake_world_surveys.py.
export const TRAIL_WORLD = {
  ...FIELD_SURVEYS, ...PARK_SURVEYS,
  "rainier": {
    "context": {
      "path": "./assets/world/places/trail-surveys/rainier-context.webp",
      "width": 896,
      "height": 896,
      "west": -122.0933862408163,
      "south": 46.63821748360815,
      "east": -121.2506137591837,
      "north": 47.21378251639185,
      "metresPerPixel": 71.429,
      "source": "usgs-naip",
      "credit": "<a href=\"https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip\">USGS / USDA NAIP</a> · <a href=\"https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/\">NASA Blue Marble</a>",
      "feathered": true
    },
    "detail": {
      "path": "./assets/national-trails/rainier/photo.jpg",
      "width": 768,
      "height": 768,
      "west": -121.69896871941,
      "south": 46.90758191895,
      "east": -121.64503128059,
      "north": 46.94441808105,
      "metresPerPixel": 5.333,
      "source": "usgs-naip",
      "credit": "<a href=\"https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip\">USGS / USDA NAIP</a>",
      "projection": "geographic"
    },
    "camera": {
      "range": 3200,
      "pitch": -61,
      "heading": 216,
      "fov": 57
    }
  },
  "anacapa": {
    "context": {
      "path": "./assets/world/places/trail-surveys/anacapa-shore-context.webp",
      "coastalCutout": true,
      "width": 896,
      "height": 896,
      "west": -119.7191844409948,
      "south": 33.72591748360815,
      "east": -119.0248155590052,
      "north": 34.30148251639185,
      "metresPerPixel": 71.429,
      "source": "usgs-naip",
      "credit": "<a href=\"https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip\">USGS / USDA NAIP</a> · <a href=\"https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/\">NASA Blue Marble</a>",
      "feathered": true
    },
    "neighborhood": {
      "path": "./assets/world/places/trail-surveys/anacapa-shore-neighborhood.webp",
      "coastalCutout": true,
      "width": 1792,
      "height": 672,
      "west": -119.47832523505,
      "south": 33.99211631127,
      "east": -119.34813106968,
      "north": 34.03258572764,
      "metresPerPixel": 6.7,
      "source": "usgs-naip",
      "credit": "<a href=\"https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip\">USDA NAIP / USGS National Map</a>",
      "projection": "geographic"
    },
    "detail": {
      "path": "./assets/world/places/trail-surveys/anacapa-shore-east.webp",
      "coastalCutout": true,
      "width": 2450,
      "height": 1240,
      "west": -119.3768,
      "south": 34.0108,
      "east": -119.35845,
      "north": 34.0186,
      "metresPerPixel": 0.69,
      "source": "usgs-naip",
      "credit": "<a href=\"https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip\">USDA NAIP / USGS National Map</a>",
      "projection": "geographic"
    },
    "camera": {
      "range": 2400,
      "pitch": -66,
      "heading": 278,
      "fov": 58
    }
  },
  "highline": {
    "context": {
      "path": "./assets/world/places/trail-surveys/highline-context.webp",
      "width": 896,
      "height": 896,
      "west": -74.38624433717328,
      "south": 40.45626748360815,
      "east": -73.62655566282672,
      "north": 41.03183251639185,
      "metresPerPixel": 71.429,
      "source": "usgs-naip",
      "credit": "<a href=\"https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip\">USGS / USDA NAIP</a> · <a href=\"https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/\">NASA Blue Marble</a>",
      "feathered": true
    },
    "detail": {
      "path": "./assets/national-trails/highline/photo.jpg",
      "width": 768,
      "height": 768,
      "west": -74.01292857455,
      "south": 40.739103738,
      "east": -73.99987142545,
      "north": 40.748996262,
      "metresPerPixel": 1.432,
      "source": "usgs-naip",
      "credit": "<a href=\"https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip\">USGS / USDA NAIP</a>",
      "projection": "geographic"
    },
    "camera": {
      "range": 960,
      "pitch": -69,
      "heading": 29,
      "fov": 56
    }
  }
};
