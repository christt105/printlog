export const CONFIG_GROUPS = [
  'Calidad / capas',
  'Paredes',
  'Relleno',
  'Velocidad',
  'Retracción',
  'Temperatura',
  'Refrigeración',
  'Soportes',
  'Adhesión',
  'Filamento',
  'Máquina',
  'G-code personalizado',
  'Otros',
] as const;

const RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/gcode$|^gcode_|_gcode_|^post_process$|^notes$|^change_filament_gcode$/, 'G-code personalizado'],
  [/retract|deretract|wipe|z_hop|lift_type|travel_slope|retraction/, 'Retracción'],
  [/fan|cooling|slow_down|overhang_fan|close_fan|additional_cooling/, 'Refrigeración'],
  [/temperature|_temp(_|$)|^temp_/, 'Temperatura'],
  [/speed|acceleration|accel|jerk|travel_speed|velocity/, 'Velocidad'],
  [/support|raft|interface_|tree_/, 'Soportes'],
  [/brim|skirt|adhesion|plate_type|bed_type|first_layer_|initial_layer|elephant_foot|draft_shield|prime_tower|bed_|curr_bed/, 'Adhesión'],
  [/infill|solid_|top_shell|bottom_shell|internal_solid|sparse|gap_fill|top_surface_pattern|bottom_surface_pattern/, 'Relleno'],
  [/line_width|^(top|bottom)_(surface|color|layer)|surface_density|min_bead|min_feature|min_width|hole_to_polyhole|make_overhang|overhang_reverse|scarf|spiral_mode|ensure_vertical|zaa_|fill_multiline|lightning|gyroid|lateral_lattice|center_of_surface|top_surface_expansion|interlocking/, 'Calidad / capas'],
  [/wall|perimeter|seam|fuzzy|detect_thin|thick_bridges|only_one_wall/, 'Paredes'],
  [/^layer_height|resolution|slice_closing|gap_close|xy_contour|xy_hole|precise|ironing|bridge|adaptive_layer|slicing_mode|arc_fitting|variable_layer|^enable_arc/, 'Calidad / capas'],
  [/flush|wiping|toolchange|preheat|prime_volume|ramming|manual_filament|mixed_color|filament_dynamic|filament_switcher|physical_extruder|master_extruder|extra_loading/, 'Filamento'],
  [/input_shaping|junction|resonance|exclude_object|power_loss|time_cost|belt_|build_plate|air_filtration|printhost|flashforge|bbl_|pellet|plugin|timelapse|disable_m73|parallel_printheads|best_object|preferred_orientation|print_sequence|print_order|print_extruder|_settings_id|inherits|compatible|different_settings|default_print_profile|default_nozzle|filename_format|grab_length|hotend|head_wrap|wrapping|max_volumetric_extrusion|max_travel_detour|ooze|start_end_points|other_layers/, 'Máquina'],
  [/^filament|^nozzle_diameter|^extrusion_multiplier|pressure_advance|flow_ratio|^default_filament|^volumetric|^required_nozzle|^tool_change/, 'Filamento'],
  [/^printer|^machine|^printable|^bed_|^extruder|^nozzle|^gcode_flavor|^thumbnails|^host|^single_extruder|^max_layer_height|^min_layer_height|^z_offset|^use_|^scan_first|^retract_/, 'Máquina'],
];

export function groupOf(key: string): string {
  for (const [pattern, group] of RULES) if (pattern.test(key)) return group;
  return 'Otros';
}
