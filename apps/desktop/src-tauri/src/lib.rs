//! Plonk Explorer's backend: Tauri commands the React frontend calls.

mod animations;
mod archive;
mod audio;
mod batch;
mod bytes;
mod catalog;
mod characters;
mod clothes;
mod cutscenes;
mod export;
mod file;
mod fs;
mod index;
mod job;
mod map;
#[cfg(target_os = "macos")]
mod menu;
mod mining;
mod model;
mod mods;
mod movies;
mod names;
mod outfits;
mod progress;
mod resource;
mod scans;
mod shaders;
mod text;
mod weapons;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = menu::add(builder);
    builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(index::Indexing::default())
        .manage(batch::Batch::default())
        .invoke_handler(tauri::generate_handler![
            fs::list_dir,
            archive::open_archive,
            index::index_game,
            index::stop_index,
            index::search_index,
            index::index_status,
            resource::resource_info,
            resource::texture_preview,
            resource::resource_text_preview,
            resource::resource_image,
            file::file_preview,
            file::file_bytes,
            catalog::vehicle_list,
            catalog::save_export,
            catalog::read_labels,
            model::model_preview,
            model::model_clip,
            model::vehicle_preview,
            model::model_materials,
            characters::characters,
            weapons::weapons,
            clothes::clothes,
            cutscenes::cutscenes,
            cutscenes::cutscene_preview,
            text::game_text,
            map::map_info,
            map::map_points,
            map::map_roads,
            map::map_lights,
            map::map_ground,
            map::map_ground_image,
            map::map_grids,
            map::world_tree,
            map::world_models,
            map::world_textures,
            map::map_shapes,
            map::map_weathers,
            map::interior_preview,
            map::map_area_preview,
            map::map_cell_preview,
            audio::audio_bank_list,
            audio::audio_stream_list,
            audio::audio_stream,
            audio::save_audio,
            clothes::garment_preview,
            weapons::weapon_part_list,
            weapons::weapon_preview,
            characters::character_part_list,
            characters::character_preview,
            characters::linked_part_list,
            animations::animation_dictionaries,
            animations::animation_clips,
            batch::export_batch,
            batch::stop_batch,
            batch::save_textures,
            batch::metadata_preview,
            batch::object_preview,
            mining::mining_overview,
            mining::compare_index,
            mining::unplaced_models,
            bytes::bytes_size,
            bytes::bytes_read,
            bytes::bytes_find,
            movies::movie_info,
            movies::save_movie,
            mods::save_mod,
            mods::read_mod,
            mods::list_mods,
            names::hash_names,
            outfits::outfit_wardrobe,
            outfits::outfit_candidates,
            outfits::outfit_hair,
            outfits::outfit_tools,
            outfits::outfit_preview,
            outfits::save_outfit,
            outfits::read_preset,
            shaders::shaders,
            shaders::shader,
            export::save_resource,
            export::save_texture,
            export::save_capture,
            export::save_model
        ])
        .run(tauri::generate_context!())
        .expect("error while running Plonk Explorer");
}
