# scripts/cinematic/studio_lighting.gd
# Opt-in studio environment. Without settings.studio.enabled == true, setup() returns false and changes nothing.
extends RefCounted

const DEFAULTS := {"enabled": false, "hdr": "", "exposure": 1.0, "yaw": 0.0, "drift": 12.0,
    "floor": true, "floorY": -1.95, "shadow": 0.6, "reflection": 0.18, "focus": 0.0}
const RANGES := {"exposure": [0.0, 4.0], "yaw": [-180.0, 180.0], "drift": [-90.0, 90.0],
    "floorY": [-4.0, -0.5], "shadow": [0.0, 1.0], "reflection": [0.0, 0.6], "focus": [0.0, 1.0]}
const FLOOR_SHADER := """
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, fog_disabled;
uniform vec4 ground : source_color;
uniform float shadow;
uniform float mirror;
varying vec2 xz;
void vertex(){ xz = VERTEX.xz; }
void fragment(){
    vec2 s = xz * vec2(.36, .62);
    float d = dot(s,s);
    float blob = (.55*exp(-5.*d)+.45*exp(-1.6*d))*shadow;
    float reflection = mirror*exp(-1.1*d);
    float fade = 1.-smoothstep(3.,9.,length(xz));
    ALBEDO = ground.rgb*(1.-blob);
    ALPHA = mix(1.-reflection,1.,blob*.9)*fade;
}
"""

var opts := {}
var active := false
var sky_on := false
var saved_sky: Sky
var saved_rot:=Vector3.ZERO
var env: Environment
var camera: Camera3D
var floor_node: MeshInstance3D
var mirror: Node3D
var attrs: CameraAttributesPractical

# Returns a complete, valid option set, or DEFAULTS (disabled) on anything unexpected.
static func normalize(raw) -> Dictionary:
    if typeof(raw) != TYPE_DICTIONARY or raw.get("enabled", false) != true:
        return DEFAULTS.duplicate()
    var out := DEFAULTS.duplicate()
    for key in raw:
        if not DEFAULTS.has(key):
            return DEFAULTS.duplicate()
        var v = raw[key]
        match typeof(DEFAULTS[key]):
            TYPE_BOOL:
                if typeof(v) != TYPE_BOOL: return DEFAULTS.duplicate()
            TYPE_FLOAT:
                if typeof(v) != TYPE_FLOAT and typeof(v) != TYPE_INT: return DEFAULTS.duplicate()
                v = float(v)
                if not is_finite(v) or (RANGES.has(key) and (v < RANGES[key][0] or v > RANGES[key][1])):
                    return DEFAULTS.duplicate()
            TYPE_STRING:
                if typeof(v) != TYPE_STRING or (v != "" and not RegEx.create_from_string("^studio\\.(hdr|exr)$").search(v)):
                    return DEFAULTS.duplicate()
        out[key] = v
    return out

func setup(root: Node3D, cam: Camera3D, environment: Environment, logo: Node3D, raw) -> bool:
    opts = normalize(raw)
    if not opts.enabled:
        return false
    if RenderingServer.get_current_rendering_method() == "gl_compatibility":
        push_warning("studio: unsupported renderer, using default look")
        return false
    env = environment
    camera = cam
    active = true
    _setup_sky()
    if opts.floor:
        _setup_floor(root, logo)
    if opts.focus > 0.0 or root.cfg.edit:
        attrs = CameraAttributesPractical.new()
        attrs.dof_blur_far_enabled = true
        attrs.dof_blur_far_transition = 5.0
        attrs.dof_blur_amount = 0.04 * opts.focus
        camera.attributes = attrs
    return true

func _setup_sky() -> void:
    if opts.hdr == "":
        return
    var img := Image.load_from_file("res://" + opts.hdr)
    if img == null or img.is_empty():
        push_warning("studio: could not read HDR, keeping default sky")
        return
    if img.get_width() > 4096:
        img.resize(4096, 2048, Image.INTERPOLATE_BILINEAR)  # bounds Metal memory
    var material := PanoramaSkyMaterial.new()
    material.panorama = ImageTexture.create_from_image(img)
    material.energy_multiplier = opts.exposure
    var sky := Sky.new()
    sky.sky_material = material
    sky.radiance_size = Sky.RADIANCE_SIZE_256
    saved_sky=env.sky
    saved_rot=env.sky_rotation
    env.sky = sky  # background stays BG_COLOR; HDR only lights and reflects
    sky_on = true

func _setup_floor(root: Node3D, logo: Node3D) -> void:
    var plane := PlaneMesh.new()
    plane.size = Vector2(18, 18)
    var material := ShaderMaterial.new()
    material.shader = Shader.new()
    material.shader.code = FLOOR_SHADER
    material.set_shader_parameter("ground", env.background_color.darkened(0.3))
    material.set_shader_parameter("shadow", opts.shadow)
    material.set_shader_parameter("mirror", opts.reflection)
    floor_node = MeshInstance3D.new()
    floor_node.mesh = plane
    floor_node.material_override = material
    floor_node.position.y = opts.floorY
    floor_node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    root.add_child(floor_node)
    if opts.reflection > 0.0 or root.cfg.edit:
        mirror = logo.duplicate()  # shares finish materials, so reveal and polish stay in sync
        root.add_child(mirror)
        mirror.visible = opts.reflection > 0.0

# Numeric edits reuse the existing environment, floor and uploaded panorama.
func tune(raw) -> void:
    if not active:
        return
    opts = normalize(raw)
    if sky_on:
        env.sky.sky_material.energy_multiplier = opts.exposure
    if floor_node:
        floor_node.position.y = opts.floorY
        floor_node.material_override.set_shader_parameter("shadow",opts.shadow)
        floor_node.material_override.set_shader_parameter("mirror",opts.reflection)
    if mirror:
        mirror.visible = opts.reflection > 0.0
    if attrs:
        attrs.dof_blur_amount = 0.04 * opts.focus

func update(t: float, logo: Node3D) -> void:
    if not active:
        return
    if sky_on:
        env.sky_rotation = Vector3(0.0, deg_to_rad(opts.yaw + opts.drift * t), 0.0)
    if mirror:
        var p := logo.global_position
        mirror.global_transform = Transform3D(Basis.from_scale(Vector3(1, -1, 1)) * logo.global_transform.basis,
            Vector3(p.x, 2.0 * opts.floorY - p.y, p.z))
    if attrs:
        attrs.dof_blur_far_distance = camera.position.z + 2.5  # background wall softens, logo stays sharp

func restore() -> void:
    if not active:
        return
    if sky_on:
        env.sky = saved_sky
        env.sky_rotation = saved_rot
    if camera:
        camera.attributes = null
    for node in [floor_node, mirror]:
        if node: node.queue_free()
    active = false
    sky_on = false
