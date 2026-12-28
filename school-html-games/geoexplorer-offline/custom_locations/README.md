# Custom panoramas

Drop your own photos or 360° panoramas into this folder and play them in
GeoExplorer Offline — no server, no internet, no editing tools required.

## File naming convention

```
lat_lng_title.jpg
```

| Part | Meaning | Example |
| --- | --- | --- |
| `lat` | Latitude in decimal degrees (negative = South) | `48.8584`, `-33.8568` |
| `lng` | Longitude in decimal degrees (negative = West) | `2.2945`, `-70.6693` |
| `title` | Words separated by underscores | `Eiffel_Tower` |

Full examples:

```
48.8584_2.2945_Eiffel_Tower.jpg
-33.8568_151.2153_Sydney_Opera_House.jpg
35.6595_139.7005_Shibuya_Crossing.png
```

The game reads the coordinates straight from the filename, so your guess is
scored against the real spot on the world map.

## Two ways to play

### 1. Upload button (quickest)

Click the upload button on the left side of the game (or **Load your own
panorama…** on the start screen) and pick one or more images named
`lat_lng_title.jpg`. They start playing immediately as a custom set.

### 2. Register files in this folder

1. Copy your images into `custom_locations/`.
2. Open `custom_locations/custom.js` and list them:

```js
window.GEO_CUSTOM_LOCATIONS = [
  { file: '48.8584_2.2945_Eiffel_Tower.jpg', lat: 48.8584, lng: 2.2945, title: 'Eiffel Tower', country: 'France' },
  { file: '35.6595_139.7005_Shibuya_Crossing.jpg', lat: 35.6595, lng: 139.7005, title: 'Shibuya Crossing', country: 'Japan' }
];
```

3. Reload `index.html`. A **Play custom set** button appears on the start
   screen.

## Tips

- **Equirectangular panoramas (2:1 width:height)** look best — they wrap
  seamlessly around 360°. Ordinary photos also work; they are simply
  stretched around the full circle.
- JPG, PNG, WebP, GIF and BMP are supported.
- Everything stays on this computer. Nothing is uploaded anywhere.
