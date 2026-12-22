# MuJoCo 3.12.0 lighting comparisons

Each link opens a pair of 640 × 480 images. Native OSMesa is on the left and WebGL is on the right. Both use the compiled vertical field of view, 43° unless specified below. The last column gives the largest absolute difference between channel means before rounding. Regions use native geom IDs with a two-pixel inset to exclude silhouettes. Rows are omitted where the region is absent.

The **floor** rows use the original checker test rectangle instead, x in [40, 600) and y in [370, 450). The camera looks at (0.3, −0.2, 0.6) from distance 5 and azimuth 60°. The infinite plane has spacing 0.05 and uniform repeats (5, 5). A default spot points down from (0, 0, 4). Each native view updates twice because MuJoCo places the grid using the previous camera position.

Other views at −89°, −45° and −15° use azimuth 90°, distance 6 and target (0, 0, 1.4). The pendulum fixture starts at hinge angle 0.8 rad. **Authored** adds a directional light without shadows and a shadow-casting spot at (2, 1, 4) with 55° cutoff, exponent 3 and attenuation (1, 0.1, 0.02). **Solid** isolates a box and capsule under the default headlight. **Sky** adds a gradient skybox. The remaining rows check finite checker, plain material, explicit sRGB and infinite checker floors.

At −70°, −30° and −10° the camera uses azimuth −140°, distance 5.5 and target (0.2, 0.3, 0.5). **Transp** uses a half-opacity box under a spot with a 50° cutoff. **Dirshadow** uses a directional light pointing along (0.5, 0.4, −1). Both disable the headlight. **Lit** combines directional and spot lights with the headlight. **Infspot** uses a downward spot over an infinite checker. **Plain_custom** tests a broad specular highlight on an infinite plane.

At −60°, −25° and −12° the camera uses 45° vertical field of view, azimuth 35°, distance 4.8 and target (−0.2, 0.1, 0.5). **Emis** uses material emission 0.4 on the red box and 0.8 on the blue sphere. **Bodylight** mounts a shadow-casting spot on a hinged capsule of radius 0.05. These two scenes use the verifier’s two passes of four-neighbor erosion. The other segmented views use a 5 × 5 minimum filter.

| Scene and elevation | Region | Native mean RGB | Viewer mean RGB | Max difference |
|---|---|---|---|---|
| [transp −70](transp70.png) | floor | 33.8, 33.8, 30.9 | 33.8, 33.8, 30.9 | 0.0 |
| [transp −70](transp70.png) | box | 40.4, 124.9, 53.8 | 40.4, 124.6, 53.8 | 0.3 |
| [transp −70](transp70.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [transp −30](transp30.png) | floor | 33.2, 33.2, 30.3 | 33.2, 33.2, 30.3 | 0.0 |
| [transp −30](transp30.png) | box | 23.0, 69.3, 30.1 | 23.1, 69.2, 30.1 | 0.1 |
| [transp −30](transp30.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [transp −10](transp10.png) | floor | 26.2, 26.2, 23.8 | 26.2, 26.2, 23.8 | 0.0 |
| [transp −10](transp10.png) | box | 6.3, 25.0, 9.5 | 6.1, 24.5, 9.1 | 0.5 |
| [transp −10](transp10.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [dirshadow −70](dirshadow70.png) | floor | 92.9, 92.9, 74.8 | 92.8, 92.8, 74.7 | 0.0 |
| [dirshadow −70](dirshadow70.png) | box | 92.9, 48.0, 36.4 | 92.9, 47.9, 36.4 | 0.0 |
| [dirshadow −70](dirshadow70.png) | capsule | 18.9, 18.9, 16.2 | 18.8, 18.8, 16.2 | 0.0 |
| [dirshadow −70](dirshadow70.png) | sphere | 19.4, 46.3, 62.9 | 19.2, 46.1, 62.7 | 0.2 |
| [dirshadow −70](dirshadow70.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [dirshadow −30](dirshadow30.png) | floor | 91.2, 91.2, 73.3 | 91.2, 91.2, 73.3 | 0.0 |
| [dirshadow −30](dirshadow30.png) | box | 29.0, 11.2, 6.6 | 29.0, 11.2, 6.6 | 0.0 |
| [dirshadow −30](dirshadow30.png) | capsule | 5.3, 5.3, 4.5 | 5.2, 5.2, 4.5 | 0.0 |
| [dirshadow −30](dirshadow30.png) | sphere | 7.7, 17.7, 23.9 | 7.6, 17.6, 23.8 | 0.2 |
| [dirshadow −30](dirshadow30.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [dirshadow −10](dirshadow10.png) | floor | 88.1, 88.1, 70.1 | 88.1, 88.1, 70.1 | 0.0 |
| [dirshadow −10](dirshadow10.png) | box | 5.9, 2.2, 1.3 | 5.9, 2.2, 1.3 | 0.0 |
| [dirshadow −10](dirshadow10.png) | capsule | 2.3, 2.3, 2.0 | 2.3, 2.3, 2.0 | 0.0 |
| [dirshadow −10](dirshadow10.png) | sphere | 3.6, 7.8, 10.4 | 3.5, 7.7, 10.2 | 0.2 |
| [dirshadow −10](dirshadow10.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [infspot −70](infspot70.png) | floor | 94.6, 74.1, 84.5 | 94.5, 74.0, 84.4 | 0.1 |
| [infspot −70](infspot70.png) | box | 155.9, 58.7, 38.9 | 155.9, 58.6, 39.3 | 0.3 |
| [infspot −70](infspot70.png) | capsule | 88.3, 88.3, 88.3 | 88.2, 88.2, 88.2 | 0.1 |
| [infspot −70](infspot70.png) | sphere | 44.0, 104.1, 163.6 | 43.9, 104.1, 163.7 | 0.1 |
| [infspot −30](infspot30.png) | floor | 40.6, 32.1, 36.4 | 40.6, 31.8, 36.3 | 0.3 |
| [infspot −30](infspot30.png) | box | 105.8, 39.8, 26.3 | 105.7, 39.7, 26.2 | 0.2 |
| [infspot −30](infspot30.png) | capsule | 85.9, 85.9, 85.9 | 85.9, 85.9, 85.9 | 0.1 |
| [infspot −30](infspot30.png) | sphere | 33.4, 78.3, 123.1 | 33.5, 78.5, 123.4 | 0.3 |
| [infspot −10](infspot10.png) | floor | 25.3, 19.8, 22.8 | 25.1, 19.7, 22.5 | 0.3 |
| [infspot −10](infspot10.png) | box | 88.0, 33.1, 21.9 | 88.0, 32.9, 22.0 | 0.1 |
| [infspot −10](infspot10.png) | capsule | 78.4, 78.4, 78.4 | 78.3, 78.3, 78.3 | 0.1 |
| [infspot −10](infspot10.png) | sphere | 28.5, 66.5, 104.4 | 28.7, 66.7, 104.7 | 0.2 |
| [infspot −10](infspot10.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [lit −70](lit70.png) | floor | 161.7, 153.7, 135.2 | 161.9, 153.8, 135.3 | 0.2 |
| [lit −70](lit70.png) | box | 182.8, 69.1, 44.5 | 182.9, 69.2, 44.3 | 0.2 |
| [lit −70](lit70.png) | capsule | 117.1, 111.9, 109.3 | 117.0, 111.8, 109.2 | 0.1 |
| [lit −70](lit70.png) | sphere | 51.9, 117.2, 177.9 | 52.0, 117.4, 178.1 | 0.2 |
| [lit −70](lit70.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [lit −30](lit30.png) | floor | 122.3, 114.2, 98.0 | 122.4, 114.4, 98.1 | 0.2 |
| [lit −30](lit30.png) | box | 140.7, 50.5, 32.7 | 140.6, 50.5, 32.8 | 0.1 |
| [lit −30](lit30.png) | capsule | 110.8, 106.8, 105.0 | 110.7, 106.7, 104.9 | 0.1 |
| [lit −30](lit30.png) | sphere | 41.2, 93.2, 142.9 | 41.4, 93.4, 143.2 | 0.2 |
| [lit −30](lit30.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [lit −10](lit10.png) | floor | 97.0, 89.3, 75.0 | 97.0, 89.3, 75.1 | 0.1 |
| [lit −10](lit10.png) | box | 123.0, 44.7, 29.6 | 122.6, 44.7, 29.6 | 0.4 |
| [lit −10](lit10.png) | capsule | 101.0, 97.6, 96.0 | 100.9, 97.5, 95.9 | 0.1 |
| [lit −10](lit10.png) | sphere | 35.0, 79.3, 122.4 | 35.1, 79.5, 122.6 | 0.2 |
| [lit −10](lit10.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [plain_custom −70](plain_custom70.png) | floor | 135.6, 114.7, 93.7 | 135.6, 114.7, 93.7 | 0.0 |
| [plain_custom −30](plain_custom30.png) | floor | 57.7, 48.3, 39.2 | 57.7, 48.2, 39.2 | 0.0 |
| [plain_custom −10](plain_custom10.png) | floor | 32.7, 27.3, 22.0 | 32.6, 27.3, 21.9 | 0.0 |
| [plain_custom −10](plain_custom10.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [emis −60](emis60.png) | floor | 34.1, 34.1, 34.1 | 34.1, 34.1, 34.1 | 0.0 |
| [emis −60](emis60.png) | box | 156.9, 39.2, 39.2 | 156.9, 38.9, 38.9 | 0.3 |
| [emis −60](emis60.png) | capsule | 62.8, 62.8, 62.8 | 62.8, 62.8, 62.8 | 0.0 |
| [emis −60](emis60.png) | sphere | 62.9, 93.3, 252.8 | 62.9, 93.3, 253.0 | 0.2 |
| [emis −60](emis60.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [emis −25](emis25.png) | floor | 21.0, 21.0, 21.0 | 21.0, 21.0, 21.0 | 0.0 |
| [emis −25](emis25.png) | box | 155.5, 39.1, 39.1 | 155.5, 39.1, 39.1 | 0.0 |
| [emis −25](emis25.png) | capsule | 68.2, 68.2, 68.2 | 68.2, 68.2, 68.2 | 0.0 |
| [emis −25](emis25.png) | sphere | 63.1, 93.6, 253.6 | 63.2, 93.6, 253.7 | 0.1 |
| [emis −25](emis25.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [emis −12](emis12.png) | floor | 14.0, 14.0, 14.0 | 14.0, 14.0, 14.0 | 0.0 |
| [emis −12](emis12.png) | box | 162.8, 41.4, 41.4 | 162.8, 41.4, 41.4 | 0.0 |
| [emis −12](emis12.png) | capsule | 63.5, 63.5, 63.5 | 63.5, 63.5, 63.5 | 0.0 |
| [emis −12](emis12.png) | sphere | 63.1, 93.6, 253.6 | 63.2, 93.7, 253.7 | 0.1 |
| [emis −12](emis12.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [bodylight −60](bodylight60.png) | floor | 71.3, 66.4, 65.9 | 71.3, 66.4, 65.9 | 0.0 |
| [bodylight −60](bodylight60.png) | rod | 91.9, 91.7, 91.7 | 91.8, 91.6, 91.6 | 0.1 |
| [bodylight −60](bodylight60.png) | box | 26.8, 53.6, 80.7 | 26.7, 53.6, 80.7 | 0.0 |
| [bodylight −60](bodylight60.png) | sphere | 149.8, 127.7, 127.7 | 149.7, 127.7, 127.7 | 0.0 |
| [bodylight −60](bodylight60.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [bodylight −25](bodylight25.png) | floor | 50.4, 44.7, 44.1 | 50.4, 44.7, 44.1 | 0.0 |
| [bodylight −25](bodylight25.png) | rod | 90.5, 90.3, 90.3 | 90.4, 90.2, 90.2 | 0.1 |
| [bodylight −25](bodylight25.png) | box | 26.9, 53.8, 80.7 | 26.8, 53.8, 80.7 | 0.0 |
| [bodylight −25](bodylight25.png) | sphere | 128.9, 114.9, 114.9 | 128.8, 115.0, 115.0 | 0.1 |
| [bodylight −25](bodylight25.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [bodylight −12](bodylight12.png) | floor | 38.6, 33.5, 32.7 | 38.6, 33.5, 32.7 | 0.0 |
| [bodylight −12](bodylight12.png) | rod | 85.4, 85.2, 85.2 | 85.3, 85.1, 85.1 | 0.1 |
| [bodylight −12](bodylight12.png) | box | 28.8, 57.6, 86.7 | 28.8, 57.6, 86.1 | 0.7 |
| [bodylight −12](bodylight12.png) | sphere | 120.4, 109.8, 109.8 | 120.3, 109.9, 109.9 | 0.1 |
| [bodylight −12](bodylight12.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [floor −89](floor89.png) | floor | 54.0, 87.8, 121.6 | 53.9, 87.8, 121.4 | 0.1 |
| [floor −45](floor45.png) | floor | 16.4, 26.4, 36.4 | 16.2, 26.4, 36.5 | 0.3 |
| [floor −15](floor15.png) | floor | 8.0, 13.0, 18.3 | 8.0, 13.0, 18.3 | 0.0 |
| [authored −89](authored89.png) | floor | 87.4, 101.2, 117.4 | 87.4, 101.2, 117.4 | 0.0 |
| [authored −89](authored89.png) | geoms | 175.0, 163.0, 148.1 | 174.9, 162.9, 148.0 | 0.1 |
| [authored −45](authored45.png) | floor | 43.4, 55.5, 69.3 | 43.5, 55.4, 69.3 | 0.1 |
| [authored −45](authored45.png) | geoms | 84.2, 80.0, 76.8 | 84.2, 80.0, 76.8 | 0.0 |
| [authored −45](authored45.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [authored −15](authored15.png) | floor | 33.0, 41.6, 52.5 | 32.8, 42.0, 52.8 | 0.4 |
| [authored −15](authored15.png) | geoms | 76.8, 76.5, 74.8 | 77.6, 77.3, 75.6 | 0.8 |
| [authored −15](authored15.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [solid −89](solid89.png) | box | 140.0, 152.6, 165.2 | 139.9, 152.6, 165.2 | 0.0 |
| [solid −89](solid89.png) | capsule | 83.4, 78.8, 65.0 | 83.4, 78.8, 65.0 | 0.0 |
| [solid −89](solid89.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [solid −45](solid45.png) | box | 67.4, 77.3, 87.2 | 67.4, 77.3, 87.2 | 0.0 |
| [solid −45](solid45.png) | capsule | 91.2, 86.1, 71.0 | 91.1, 86.1, 71.0 | 0.0 |
| [solid −45](solid45.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [solid −15](solid15.png) | box | 84.8, 96.3, 107.6 | 84.8, 96.1, 107.5 | 0.2 |
| [solid −15](solid15.png) | capsule | 102.2, 96.7, 80.4 | 102.2, 96.7, 80.4 | 0.0 |
| [solid −15](solid15.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [pendulum −89](pendulum89.png) | floor | 53.2, 60.9, 69.8 | 53.2, 60.9, 69.8 | 0.0 |
| [pendulum −89](pendulum89.png) | geoms | 110.0, 101.7, 96.8 | 110.0, 101.6, 96.7 | 0.0 |
| [pendulum −45](pendulum45.png) | floor | 21.0, 26.0, 33.0 | 20.0, 26.0, 33.0 | 1.0 |
| [pendulum −45](pendulum45.png) | geoms | 62.3, 59.4, 58.1 | 62.4, 59.4, 58.1 | 0.0 |
| [pendulum −45](pendulum45.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [pendulum −15](pendulum15.png) | floor | 11.0, 14.0, 18.0 | 11.0, 14.0, 18.0 | 0.0 |
| [pendulum −15](pendulum15.png) | geoms | 68.6, 68.7, 68.4 | 69.5, 69.6, 69.3 | 0.9 |
| [pendulum −15](pendulum15.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [sky −89](sky89.png) | floor | 53.2, 60.9, 69.8 | 53.2, 60.9, 69.8 | 0.0 |
| [sky −89](sky89.png) | geoms | 110.0, 101.7, 96.8 | 110.0, 101.6, 96.7 | 0.0 |
| [sky −45](sky45.png) | floor | 21.0, 26.0, 33.0 | 20.0, 26.0, 33.0 | 1.0 |
| [sky −45](sky45.png) | geoms | 62.3, 59.4, 58.1 | 62.4, 59.4, 58.1 | 0.0 |
| [sky −45](sky45.png) | background | 33.3, 52.6, 75.9 | 33.3, 52.6, 75.8 | 0.0 |
| [sky −15](sky15.png) | floor | 11.0, 14.0, 18.0 | 11.0, 14.0, 18.0 | 0.0 |
| [sky −15](sky15.png) | geoms | 68.6, 68.7, 68.4 | 69.5, 69.6, 69.3 | 0.9 |
| [sky −15](sky15.png) | background | 40.5, 67.5, 100.6 | 40.5, 67.5, 100.5 | 0.0 |
| [checker −89](checker89.png) | floor | 62.8, 71.3, 80.0 | 62.8, 71.2, 80.0 | 0.0 |
| [checker −89](checker89.png) | geoms | 110.0, 101.7, 96.8 | 110.0, 101.6, 96.7 | 0.0 |
| [checker −45](checker45.png) | floor | 40.0, 45.0, 50.5 | 39.5, 45.0, 50.5 | 0.5 |
| [checker −45](checker45.png) | geoms | 62.3, 59.4, 58.1 | 62.4, 59.4, 58.1 | 0.0 |
| [checker −45](checker45.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [checker −15](checker15.png) | floor | 21.1, 24.0, 27.0 | 21.1, 24.0, 27.0 | 0.0 |
| [checker −15](checker15.png) | geoms | 68.6, 68.7, 68.4 | 69.5, 69.6, 69.3 | 0.9 |
| [checker −15](checker15.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [plain −89](plain89.png) | floor | 103.0, 90.2, 77.5 | 102.9, 90.2, 77.4 | 0.0 |
| [plain −89](plain89.png) | geoms | 110.0, 101.7, 96.8 | 110.0, 101.6, 96.7 | 0.0 |
| [plain −45](plain45.png) | floor | 59.0, 49.0, 39.0 | 59.0, 49.0, 39.0 | 0.0 |
| [plain −45](plain45.png) | geoms | 62.3, 59.4, 58.1 | 62.4, 59.4, 58.1 | 0.0 |
| [plain −45](plain45.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [plain −15](plain15.png) | floor | 31.0, 26.0, 21.0 | 31.0, 26.0, 21.0 | 0.0 |
| [plain −15](plain15.png) | geoms | 68.6, 68.7, 68.4 | 69.5, 69.6, 69.3 | 0.9 |
| [plain −15](plain15.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [srgb −89](srgb89.png) | floor | 23.4, 30.3, 38.5 | 23.3, 30.1, 38.5 | 0.2 |
| [srgb −89](srgb89.png) | geoms | 110.0, 101.7, 96.8 | 110.0, 101.6, 96.7 | 0.0 |
| [srgb −45](srgb45.png) | floor | 15.0, 19.5, 24.5 | 14.5, 19.0, 24.5 | 0.5 |
| [srgb −45](srgb45.png) | geoms | 62.3, 59.4, 58.1 | 62.4, 59.4, 58.1 | 0.0 |
| [srgb −45](srgb45.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [srgb −15](srgb15.png) | floor | 8.0, 10.0, 13.0 | 8.0, 10.0, 13.0 | 0.0 |
| [srgb −15](srgb15.png) | geoms | 68.6, 68.7, 68.4 | 69.5, 69.6, 69.3 | 0.9 |
| [srgb −15](srgb15.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |
| [infinite −89](infinite89.png) | floor | 62.4, 70.8, 79.5 | 62.4, 70.8, 79.5 | 0.0 |
| [infinite −89](infinite89.png) | geoms | 110.0, 101.7, 96.8 | 110.0, 101.6, 96.7 | 0.0 |
| [infinite −45](infinite45.png) | floor | 39.9, 45.1, 50.6 | 39.6, 45.1, 50.6 | 0.3 |
| [infinite −45](infinite45.png) | geoms | 62.3, 59.4, 58.1 | 62.4, 59.4, 58.1 | 0.0 |
| [infinite −15](infinite15.png) | floor | 21.1, 24.0, 27.0 | 21.1, 24.0, 27.0 | 0.0 |
| [infinite −15](infinite15.png) | geoms | 68.6, 68.7, 68.4 | 69.5, 69.6, 69.3 | 0.9 |
| [infinite −15](infinite15.png) | background | 0.0, 0.0, 0.0 | 0.0, 0.0, 0.0 | 0.0 |

## Live pendulum

The [recording](pendulum.mp4) was captured locally on WSL2 with the NVIDIA GeForce RTX 5070 Ti. The [canvas log](raf-hashes.json) reports `ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce RTX 5070 Ti), OpenGL ES 3.1)`. [ffprobe](ffprobe.json) counted 180 frames at 60 fps. [mpdecimate](mpdecimate.txt) kept all 180.

Run this from the evidence directory to verify every [raw canvas frame](pendulum.rgba.gz) against its SHA-256 digest. WebGL returns bottom-up RGBA bytes before the vertical flip and lossy MP4 encoding.

```sh
python3 - <<'PYTHON'
import gzip, hashlib, json
frames = json.load(open('raf-hashes.json'))['hashes']
assert len(frames) == len({f['sha256'] for f in frames}) == 180
with gzip.open('pendulum.rgba.gz') as stream:
    for frame in frames:
        assert hashlib.sha256(stream.read(480 * 360 * 4)).hexdigest() == frame['sha256']
    assert not stream.read()
PYTHON
```
