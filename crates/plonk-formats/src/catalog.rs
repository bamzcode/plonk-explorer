//! Game-data catalogs built by SixNG from the scans: vehicles (with their handling) for now.
//!
//! SixNG reads its scans from a work folder (`<work>/index`), the layout [`crate::scan_archive`] writes when given
//! `<work>/index` as its cache: the scans Plonk Explorer made are reused, not repeated.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use anyhow::{Context, Result};
use serde::Serialize;
use serde_json::Value;
use sixng_core::export::Workspace;
use sixng_core::{classify, meta7a, pso, vehicles};

use crate::model::VEHICLE_MODELS;
use crate::{ScanPhase, scan_archive};

/// The archives the vehicle catalog reads: the vehicle tables (`packs.rpf`), the game text and handling records
/// (`data.rpf`, optional), and the vehicle models (`levels.rpf`, optional). The models' names are the vehicles'
/// model names: without that scan, no vehicle has one, and none can be shown.
pub const VEHICLE_ARCHIVES: [&str; 3] = ["packs.rpf", "data.rpf", VEHICLE_MODELS];

/// Left beside `vehicles.json` once it is built with every archive of [`VEHICLE_ARCHIVES`] scanned. Tables built
/// before 1.1.7 could have been built without the vehicle models, so without a model name for any vehicle, and were
/// kept until `packs.rpf` or `data.rpf` changed: those are built again once.
const TABLES_MARK: &str = "vehicles.complete";

/// Whether the vehicle tables must be built (again): never built, built without every archive scanned, or older than
/// one of `inputs`.
fn tables_stale(tables: &Path, mark: &Path, inputs: &[PathBuf]) -> bool {
    !mark.is_file() || crate::model::stale(tables, inputs)
}

/// SixNG's vehicle tables in `<out>/vehicles/vehicles.json`, built when [`tables_stale`]. The archives of
/// [`VEHICLE_ARCHIVES`] must be scanned first. Returns the file and whether it was built now.
pub(crate) fn vehicle_tables(workspace: &Workspace, game_root: &Path, out: &Path) -> Result<(PathBuf, bool)> {
    let tables = out.join("vehicles").join("vehicles.json");
    let mark = out.join("vehicles").join(TABLES_MARK);
    let inputs: Vec<PathBuf> = VEHICLE_ARCHIVES.iter().map(|id| game_root.join(id)).collect();
    if !tables_stale(&tables, &mark, &inputs) {
        return Ok((tables, false));
    }
    vehicles::build(workspace, out)?;
    std::fs::write(&mark, b"")?;
    Ok((tables, true))
}

/// One vehicle model, flattened for a table.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Vehicle {
    /// Model name (`phoenix`), when a scanned resource carries it; otherwise only the hash is known.
    pub model: Option<String>,
    /// Without a model name: a name whose hash is the model hash, from the game's own words (its name dictionary, or
    /// its display name written as one word). It names the vehicle, but no model file carries it.
    pub name_guess: Option<String>,
    /// Joaat hash of the model name, 8 hex digits: the stable id.
    pub model_hash: String,
    /// The game's own name for it (English text table).
    pub display_name: Option<String>,
    /// Its maker's name (English text table).
    pub make: Option<String>,
    /// The handling record it uses, 8 hex digits.
    pub handling_id: Option<String>,
    /// Name of that handling record, when known.
    pub handling_name: Option<String>,
    pub configurations: usize,
    pub palettes: usize,
    /// Body colour of the first configuration, as it shows on screen (`#rrggbb`).
    pub colour: Option<String>,
    /// Rim and tyre models of the first configuration.
    pub rim: Option<String>,
    pub tyre: Option<String>,
    /// Largest steering angle, radians.
    pub steering_lock: Option<f64>,
    /// Handling values, under their GTA V names: kg, km/h, count, N/kg.
    pub mass: Option<f64>,
    pub max_speed: Option<f64>,
    pub gears: Option<f64>,
    pub drive_force: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VehicleCatalog {
    /// By display name, then model name, then hash.
    pub vehicles: Vec<Vehicle>,
    /// SixNG's full records: every field it decodes (configurations, palettes, part groups, lights, mods).
    pub vehicles_json: PathBuf,
    /// Full handling records, when `data.rpf` is there.
    pub handling_json: Option<PathBuf>,
}

/// First number under `key` anywhere in `value` (handling components nest their fields).
fn find_number(value: &Value, key: &str) -> Option<f64> {
    match value {
        Value::Object(map) => map
            .get(key)
            .and_then(Value::as_f64)
            .or_else(|| map.values().find_map(|inner| find_number(inner, key))),
        Value::Array(items) => items.iter().find_map(|inner| find_number(inner, key)),
        _ => None,
    }
}

fn text(value: &Value) -> Option<String> {
    value.as_str().map(str::to_owned)
}

/// A name for a vehicle without a model name: one whose hash is its model hash, from `dictionary` (the game's name
/// dictionary) or else its display name as one lower-case word (`Bus` → `bus`).
fn guess_name(vehicle: &Vehicle, dictionary: impl Fn(u32) -> Option<String>) -> Option<String> {
    let hash = u32::from_str_radix(&vehicle.model_hash, 16).ok()?;
    let spoken = vehicle.display_name.as_deref().map(|name| {
        name.chars()
            .filter(char::is_ascii_alphanumeric)
            .collect::<String>()
            .to_ascii_lowercase()
    });
    dictionary(hash)
        .into_iter()
        .chain(spoken)
        .find(|name| !name.is_empty() && crate::names::hash(name) == hash)
}

/// Joins SixNG's `vehicles.json` and `handling.json` (both parsed) into table rows.
pub fn vehicle_rows(vehicles: &Value, handling: Option<&Value>) -> Vec<Vehicle> {
    let handling_field = meta7a::field_name(0xec41_bd9c); // handlingId, case-sensitive joaat
    let records: HashMap<&str, &Value> = handling
        .and_then(|h| h["records"].as_array())
        .into_iter()
        .flatten()
        .filter_map(|record| Some((record["handling"].as_str()?, record)))
        .collect();

    let mut rows: Vec<Vehicle> = vehicles["vehicles"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|vehicle| {
            let model_hash = vehicle["model_hash"].as_str().unwrap_or_default().to_owned();
            // A model without its own handlingId uses the record named like itself.
            let handling_id = vehicle["model_info"][&handling_field]
                .as_u64()
                .filter(|id| *id != 0)
                .map(|id| format!("{id:08x}"))
                .or_else(|| records.contains_key(model_hash.as_str()).then(|| model_hash.clone()));
            let record = handling_id.as_deref().and_then(|id| records.get(id)).copied();
            let first = &vehicle["configurations"][0];
            Vehicle {
                model: text(&vehicle["model"]),
                name_guess: None,
                display_name: text(&vehicle["display_name"]),
                make: text(&vehicle["make"]),
                handling_name: record.and_then(|r| text(&r["name"])),
                configurations: vehicle["configurations"].as_array().map_or(0, Vec::len),
                palettes: vehicle["palettes"].as_array().map_or(0, Vec::len),
                colour: text(&first["colour"]["srgb_if_linear"]),
                rim: text(&first["rim"]),
                tyre: text(&first["tyre"]),
                steering_lock: vehicle["steering_lock"].as_f64(),
                mass: record.and_then(|r| find_number(&r["components"], "fMass")),
                max_speed: record.and_then(|r| find_number(&r["components"], "fInitialDriveMaxFlatVel")),
                gears: record.and_then(|r| find_number(&r["components"], "nInitialDriveGears")),
                drive_force: record.and_then(|r| find_number(&r["components"], "fInitialDriveForce")),
                handling_id,
                model_hash,
            }
        })
        .collect();
    rows.sort_by(|a, b| {
        let key = |v: &Vehicle| {
            (
                v.display_name.is_none(),
                v.display_name.clone(),
                v.model.clone(),
                v.model_hash.clone(),
            )
        };
        key(a).cmp(&key(b))
    });
    rows
}

fn read_json(path: &Path) -> Result<Value> {
    let bytes = std::fs::read(path).with_context(|| format!("cannot read {}", path.display()))?;
    Ok(serde_json::from_slice(&bytes)?)
}

/// Builds the vehicle catalog of the game in `game_root`.
///
/// Scans `packs.rpf`, `data.rpf` and `levels.rpf` first if needed (cached in `<work>/index`, progress through `progress`), then
/// lets SixNG decode the vehicle tables and the handling records into `<work>/catalog`. Model names come from every
/// scanned archive: index the whole game for the most names.
pub fn vehicle_catalog(
    game_root: &Path,
    work_dir: &Path,
    progress: impl Fn(&str, ScanPhase, u64, u64) + Send + Sync + 'static,
) -> Result<VehicleCatalog> {
    let workspace = Workspace::new(game_root, work_dir);
    let progress = std::sync::Arc::new(progress);
    for id in VEHICLE_ARCHIVES {
        let path = game_root.join(id);
        if !path.is_file() {
            anyhow::ensure!(
                id != "packs.rpf",
                "{} has no packs.rpf: no vehicle tables",
                game_root.display()
            );
            continue;
        }
        let report = std::sync::Arc::clone(&progress);
        scan_archive(&path, id, &workspace.index_dir(), move |phase, done, total| {
            report(id, phase, done, total);
        })?;
    }

    // Decoding the tables and the handling records takes a minute and more: done again only when an archive changes.
    let out = work_dir.join("catalog");
    let (vehicles_json, rebuilt) = vehicle_tables(&workspace, game_root, &out)?;
    let inputs: Vec<PathBuf> = VEHICLE_ARCHIVES.iter().map(|id| game_root.join(id)).collect();

    let handling_json = match workspace.resolve("data.rpf") {
        Ok(data) => {
            let handling = out.join("pso").join("handling.json");
            // Handling records are named after the models too: built again with the tables.
            if rebuilt || crate::model::stale(&handling, &inputs) {
                let index = crate::index_cache::load(&workspace.index_dir(), &data.id)?;
                let records: Vec<_> = index.entries.iter().filter(|e| e.kind == classify::Kind::Pso).collect();
                pso::export_handling(&data, &records, &vehicles::model_names(&workspace), &out)?;
            }
            Some(handling)
        }
        Err(_) => None,
    };

    let handling = handling_json.as_deref().map(read_json).transpose()?;
    let mut vehicles = vehicle_rows(&read_json(&vehicles_json)?, handling.as_ref());
    for vehicle in vehicles.iter_mut().filter(|v| v.model.is_none()) {
        vehicle.name_guess = guess_name(vehicle, |hash| {
            crate::names::lookup(game_root, work_dir, hash)
                .into_iter()
                .next()
                .map(|found| found.name)
        });
    }
    Ok(VehicleCatalog {
        vehicles,
        vehicles_json,
        handling_json,
    })
}

/// The catalog as CSV: one line per vehicle, the columns of [`Vehicle`].
pub fn vehicles_csv(vehicles: &[Vehicle]) -> String {
    fn cell(value: Option<impl ToString>) -> String {
        let text = value.map(|v| v.to_string()).unwrap_or_default();
        if text.contains([',', '"', '\n']) {
            format!("\"{}\"", text.replace('"', "\"\""))
        } else {
            text
        }
    }
    let mut csv = String::from(
        "model_hash,model,display_name,make,handling_id,handling_name,configurations,palettes,colour,rim,tyre,\
         steering_lock,mass,max_speed,gears,drive_force\n",
    );
    for v in vehicles {
        let row = [
            cell(Some(&v.model_hash)),
            cell(v.model.as_ref()),
            cell(v.display_name.as_ref()),
            cell(v.make.as_ref()),
            cell(v.handling_id.as_ref()),
            cell(v.handling_name.as_ref()),
            cell(Some(v.configurations)),
            cell(Some(v.palettes)),
            cell(v.colour.as_ref()),
            cell(v.rim.as_ref()),
            cell(v.tyre.as_ref()),
            cell(v.steering_lock),
            cell(v.mass),
            cell(v.max_speed),
            cell(v.gears),
            cell(v.drive_force),
        ];
        csv.push_str(&row.join(","));
        csv.push('\n');
    }
    csv
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn sample() -> (Value, Value) {
        let handling_field = meta7a::field_name(0xec41_bd9c);
        let vehicles = json!({ "vehicles": [
            {
                "model": "synthetic_coupe", "model_hash": "11111111", "display_name": "Coupe, \"S\"", "make": "Maker",
                "model_info": { handling_field.clone(): 0x2222_2222_u64 },
                "configurations": [
                    { "colour": { "srgb_if_linear": "#336699" }, "rim": "rim_a", "tyre": "tyre_b" },
                    { "colour": null }
                ],
                "palettes": [[1]], "steering_lock": 0.7
            },
            { "model": null, "model_hash": "33333333", "model_info": null, "configurations": [], "palettes": [] },
            { "model": "self_handled", "model_hash": "44444444", "display_name": "Alpha", "model_info": {},
              "configurations": [], "palettes": [] }
        ]});
        let handling = json!({ "records": [
            { "handling": "22222222", "name": "coupe_handling", "components": [
                { "_struct": "body", "fMass": 1450.0, "nested": { "nInitialDriveGears": 6 } },
                { "fInitialDriveMaxFlatVel": 160.0, "fInitialDriveForce": 0.31 }
            ]},
            { "handling": "44444444", "name": "self_handled", "components": [{ "fMass": 900 }] }
        ]});
        (vehicles, handling)
    }

    #[test]
    fn guesses_a_name_only_when_its_hash_matches() {
        let bus = Vehicle {
            model_hash: format!("{:08x}", crate::names::hash("bus")),
            display_name: Some("Bus".into()),
            ..Vehicle::default()
        };
        let none = |_| None;
        assert_eq!(guess_name(&bus, none).as_deref(), Some("bus"));
        // The dictionary first, when its name hashes to the model hash; a wrong one is not taken.
        let dictionary = |_| Some("coach".to_owned());
        assert_eq!(guess_name(&bus, dictionary).as_deref(), Some("bus"));
        let train = Vehicle {
            model_hash: format!("{:08x}", crate::names::hash("freight")),
            ..Vehicle::default()
        };
        assert_eq!(
            guess_name(&train, |_| Some("freight".to_owned())).as_deref(),
            Some("freight")
        );
        // A display name that is not the model's name: nothing.
        let buffalo = Vehicle {
            model_hash: "36f2d2cf".into(),
            display_name: Some("'19 Buffalo".into()),
            ..Vehicle::default()
        };
        assert_eq!(guess_name(&buffalo, none), None);
    }

    #[test]
    fn tables_are_built_again_once_without_the_mark() {
        let dir = std::env::temp_dir().join(format!("plonk-tables-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let (tables, mark, archive) = (dir.join("vehicles.json"), dir.join(TABLES_MARK), dir.join("levels.rpf"));
        std::fs::write(&archive, b"archive").unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        std::fs::write(&tables, b"{}").unwrap();
        let inputs = [archive.clone()];

        // Built by 1.1.6 or earlier: no mark, so built again even though no archive changed.
        let before_fix = tables_stale(&tables, &mark, &inputs);
        std::fs::write(&mark, b"").unwrap();
        let current = tables_stale(&tables, &mark, &inputs);
        std::thread::sleep(std::time::Duration::from_millis(20));
        std::fs::write(&archive, b"a newer archive").unwrap();
        let archive_changed = tables_stale(&tables, &mark, &inputs);
        let never_built = tables_stale(&dir.join("missing.json"), &mark, &inputs);
        std::fs::remove_dir_all(&dir).unwrap();

        assert!(before_fix);
        assert!(!current);
        assert!(archive_changed);
        assert!(never_built);
    }

    #[test]
    fn joins_vehicles_with_their_handling() {
        let (vehicles, handling) = sample();
        let rows = vehicle_rows(&vehicles, Some(&handling));

        let names: Vec<_> = rows.iter().map(|v| v.model_hash.as_str()).collect();
        assert_eq!(names, ["44444444", "11111111", "33333333"]);
        let coupe = &rows[1];
        assert_eq!(coupe.handling_id.as_deref(), Some("22222222"));
        assert_eq!(coupe.handling_name.as_deref(), Some("coupe_handling"));
        assert_eq!(
            (coupe.mass, coupe.gears, coupe.max_speed),
            (Some(1450.0), Some(6.0), Some(160.0))
        );
        assert_eq!((coupe.configurations, coupe.palettes), (2, 1));
        assert_eq!(coupe.colour.as_deref(), Some("#336699"));
        assert_eq!(
            (coupe.rim.as_deref(), coupe.tyre.as_deref()),
            (Some("rim_a"), Some("tyre_b"))
        );
        // No handlingId of its own: the record with its model hash.
        assert_eq!(rows[0].mass, Some(900.0));
        assert_eq!(
            rows[2],
            Vehicle {
                model_hash: "33333333".into(),
                ..Vehicle::default()
            }
        );
    }

    #[test]
    fn writes_csv_with_quoted_cells() {
        let (vehicles, handling) = sample();
        let csv = vehicles_csv(&vehicle_rows(&vehicles, Some(&handling)));
        let lines: Vec<_> = csv.lines().collect();
        assert_eq!(lines.len(), 4);
        assert!(lines[0].starts_with("model_hash,model,display_name"));
        assert!(
            lines[2].starts_with("11111111,synthetic_coupe,\"Coupe, \"\"S\"\"\",Maker,22222222,coupe_handling,2,1,")
        );
        assert_eq!(lines[3], "33333333,,,,,,0,0,,,,,,,,");
    }
}
