/* GeoExplorer Offline — custom_locations/custom.js
   Register your own panoramas here so they appear on the start screen.

   1. Drop image files into this folder (next to this file).
   2. Add one line per image to the array below:

      window.GEO_CUSTOM_LOCATIONS = [
        { file: '48.8584_2.2945_Eiffel_Tower.jpg', lat: 48.8584, lng: 2.2945, title: 'Eiffel Tower', country: 'France' }
      ];

   File naming convention:  lat_lng_title.jpg
     • latitude first, longitude second (negative for South / West)
     • separate the parts with underscores
     • e.g.  -33.8568_151.2153_Sydney_Opera_House.jpg

   You can also skip this file entirely and use the upload button in the
   game (or "Load your own panorama…" on the start screen) — any image
   named lat_lng_title.jpg can be played straight from your computer.
*/
window.GEO_CUSTOM_LOCATIONS = [];
