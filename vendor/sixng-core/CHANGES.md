# Changes made by Plonk Explorer

This is `crates/sixng-core` of [SixNG](https://github.com/holdmysocks/SixNG) at commit
`e46a7f81053ced73e253cb693bde383efe86aa3f`, under the GNU General Public License v3.0 only (`LICENSE`). Its
`examples/` folder is left out, and `Cargo.toml` writes out the values it took from SixNG's workspace. Changes,
marked `Plonk Explorer` in the code:

- 2026-12-20, `src/vehexport.rs`: a wheel whose collision disc is much narrower than its rim and tyre models scaled
  to its radius (bicycles, wheelchairs) takes the disc's width (`narrowed`). Before, every wheel kept the models'
  own proportions, so a bicycle got a car-wide tyre.
- 2026-12-20, `src/export.rs`: `skeleton_clip_glb` writes a model's own skeleton alone with one clip as its animation,
  so the clip plays on the model's GLB.
