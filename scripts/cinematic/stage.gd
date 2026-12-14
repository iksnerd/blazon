extends Node3D

var logo: Node3D
var key := DirectionalLight3D.new()
var frame := 0
var compare_svg := false
var still := false
var studio = preload("res://studio_lighting.gd").new()
var rim := DirectionalLight3D.new()
var cfg
var camera := Camera3D.new()
var cloud: MultiMeshInstance3D
var dust := ShaderMaterial.new()
var finishes: Array[ShaderMaterial] = []
var mist := ShaderMaterial.new()
var mist_layer: CanvasLayer
var backdrop := ShaderMaterial.new()

var wall:=MeshInstance3D.new()
# A transparent render (cfg.transparent) draws the logo, its glow and its particles on nothing: no backdrop, no mist, no floor.
var clear := false

func setup_backdrop():
    var plane:=QuadMesh.new()
    plane.size=Vector2(32.,20.)
    wall.mesh=plane
    wall.position.z=-6.
    var shader:=Shader.new()
    shader.code="""
shader_type spatial;
render_mode unshaded, fog_disabled;
uniform vec4 base : source_color;
uniform vec4 accent : source_color;
uniform int rig;
uniform float strength;
uniform float progress;
void fragment(){
    vec2 p=SCREEN_UV-.5;
    float pool=exp(-dot(p*vec2(2.,3.4),p*vec2(2.,3.4)));
    float drift=.12*sin(progress*3.14159);
    vec3 light=vec3(0.);
    if(rig==1){
        light=vec3(.11,.145,.20)*pool*(.75-p.y);
    }else if(rig==2){
        light=(vec3(.035,.12,.25)*smoothstep(.0,.55,-p.x+drift)+accent.rgb*smoothstep(.0,.55,p.x+.12)*.28)*pool;
    }else if(rig==3){
        light=accent.rgb*.25*exp(-abs(p.y-.05)*8.-p.x*p.x*10.)+vec3(.025,.038,.06)*pool;
    }
    // Static screen-space dither breaks up tonal bands without temporal sparkle.
    float noise=fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))-.5;
    ALBEDO=max(vec3(0.),base.rgb+strength*light*.29+vec3(noise*.0026));
}
"""
    backdrop.shader=shader
    backdrop.set_shader_parameter("base",Color(cfg.background))
    backdrop.set_shader_parameter("accent",Color(cfg.accent))
    wall.material_override=backdrop
    add_child(wall)

# Keep the reveal in the opaque pass. Each mesh retains its imported pigment.
func setup_finish():
    var shader := Shader.new()
    shader.code=FileAccess.get_file_as_string("res://finish.gdshader")
    for part in logo.find_children("*","MeshInstance3D",true,false):
        for index in range(part.mesh.get_surface_count()):
            var source = part.get_active_material(index)
            var finish := ShaderMaterial.new()
            finish.shader=shader
            finish.set_shader_parameter("filter_highlights",cfg.quality!="draft")
            finish.set_shader_parameter("pigment",source.albedo_color)
            finish.set_shader_parameter("metal",source.metallic)
            finish.set_shader_parameter("rough",source.roughness)
            finish.set_shader_parameter("accent",Color(cfg.accent))
            finish.set_shader_parameter("amount",0.0 if compare_svg else cfg.iridescence)
            finish.set_shader_parameter("assembling",cfg.particles>0)
            finishes.append(finish)
            part.set_surface_override_material(index,finish)

func setup_mist():
    var layer := CanvasLayer.new()
    mist_layer = layer
    add_child(layer)
    var rect := ColorRect.new()
    layer.add_child(rect)
    rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    var shader := Shader.new()
    shader.code = """
shader_type canvas_item;
uniform float progress;
uniform float amount;
uniform vec4 tint : source_color;
float hash(vec2 p) {return fract(sin(dot(p,vec2(38.1,83.5)))*4321.);}
float noise(vec2 p) {
    vec2 i=floor(p);
    vec2 f=smoothstep(vec2(0.),vec2(1.),fract(p));
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void fragment(){
    vec2 p=UV*vec2(4.,8.)-vec2(progress*1.6,progress*.32);
    float n=.5*noise(p)+.28*noise(2.1*p)+.14*noise(4.3*p)+.08*noise(9.*p);
    float height=UV.y-.56-.27*smoothstep(.04,.77,progress)+.33*(n-.5);
    float fog=smoothstep(-.25,.25,height)*(.4+.6*n);
    float light=exp(-abs(UV.x-.48)*2.8);
    COLOR=vec4(tint.rgb*(.18+.45*light)*n,amount*fog);
}
"""
    mist.shader=shader
    mist.set_shader_parameter("tint",Color(cfg.accent))
    mist.set_shader_parameter("amount",cfg.mist)
    rect.material=mist


func setup_cloud():
    cloud=MultiMeshInstance3D.new()
    var points := FileAccess.open(cfg.get("folder","res://")+"points.bin",FileAccess.READ)
    var batch := MultiMesh.new()
    batch.transform_format = MultiMesh.TRANSFORM_3D
    batch.mesh = QuadMesh.new()
    # The file is the truth: the editor can move the slider while a new cloud is being made.
    batch.instance_count = int(points.get_length()/12)
    for i in range(batch.instance_count):
        var target := Vector3(points.get_float(),points.get_float(),points.get_float())
        batch.set_instance_transform(i,Transform3D(Basis.IDENTITY,target))
    var shader := Shader.new()
    shader.code = """
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled;
uniform float progress;
uniform vec4 tint : source_color;
varying float energy;
float rand1(float n) {return fract(sin(n*12.9898)*43758.5453);}
void vertex(){
    float n=float(INSTANCE_ID);
    float s=rand1(n+1.);
    float delay=rand1(n+7.);
    float radius=rand1(n+21.);
    float scatter=1.-smoothstep(.015+.08*delay,.245+.095*delay,progress);
    // A sparse opening fills in as the logo assembles.
    float density=smoothstep(.0,.13,progress+.16-.27*rand1(n+43.));
    float arm=floor(4.*s)*1.570796;
    float turn=arm+radius*5.+scatter*2.7+(delay-.5)*(.21+radius*.42);
    vec3 start=vec3(cos(turn)*5.5,sin(turn)*3.1,7.*rand1(n+37.)-2.)*(.14+radius);
    vec3 center=(VIEW_MATRIX*MODEL_MATRIX*vec4(0.,0.,0.,1.)).xyz;
    center=mix(center,vec3(0.,0.,center.z)+start,scatter);
    float size=mix(.022,.095,pow(radius,6.))*(.53+.33*scatter);
    POSITION=PROJECTION_MATRIX*vec4(center+vec3(VERTEX.xy*size,0.),1.);
    energy=density*(.39+1.6*pow(delay,4.))*(1.-scatter*.53)*(1.-smoothstep(.61,.76,progress))*(1.+.95*exp(-pow(abs(progress-.61)*19.,2.)));
}
void fragment(){
    vec2 d=UV-.5;
    float r=dot(d,d);
    ALBEDO=mix(tint.rgb,vec3(1.,.85,.56),exp(-r*95.));
    ALPHA=clamp(energy*(exp(-r*62.)+.17*exp(-r*14.)),0.,1.);
}
"""
    dust.shader=shader
    dust.set_shader_parameter("tint",Color(cfg.accent))
    cloud.multimesh=batch
    cloud.material_override=dust
    add_child(cloud)


func apply_quality():
    # Keep gallery thumbnails cheap even when the preview and export are supersampled.
    var quality = "draft" if still else cfg.quality
    get_viewport().msaa_3d=Viewport.MSAA_2X if quality=="draft" else Viewport.MSAA_4X
    get_viewport().scaling_3d_mode=Viewport.SCALING_3D_MODE_BILINEAR
    get_viewport().scaling_3d_scale=2.0 if quality=="ultra" else 1.0
    for finish in finishes:
        finish.set_shader_parameter("filter_highlights",quality!="draft")

func _ready():
    if cfg==null:
        cfg=JSON.parse_string(FileAccess.get_file_as_string("res://settings.json"))
    if not cfg.edit:
        DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_MINIMIZED)
    var doc := GLTFDocument.new()
    var state := GLTFState.new()
    if doc.append_from_file(cfg.get("folder","res://")+"logo.glb", state) != OK:
        push_error("Could not import logo.glb")
        get_tree().quit(2)
        return
    logo = doc.generate_scene(state)
    add_child(logo)
    setup_finish()
    clear = cfg.get("transparent", false)
    if cfg.mist > 0 and not clear:
        setup_mist()
    if cfg.particles > 0 and not still:
        setup_cloud()
    # Supersample only the 3D buffer. Movie frames keep their requested size and alpha.
    apply_quality()
    camera.position.z = 8.0
    camera.fov = 34.0
    add_child(camera)
    var env := Environment.new()
    env.background_mode = Environment.BG_CLEAR_COLOR if clear else Environment.BG_COLOR
    env.background_color = Color(cfg.background)
    env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
    env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
    env.sky = Sky.new()
    var sky := ProceduralSkyMaterial.new()
    sky.sky_top_color = Color("#304370")
    sky.sky_horizon_color = Color("#8997b2")
    sky.ground_horizon_color = Color("#495065")
    sky.ground_bottom_color = Color("#101422")
    env.sky.sky_material = sky
    env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
    env.glow_bloom=.24
    camera.environment = env
    var studio_options: Dictionary = cfg.get("studio",{}).duplicate()
    if clear:
        studio_options["floor"]=false
    else:
        setup_backdrop()
    studio.setup(self,camera,env,logo,studio_options)
    key.light_energy = cfg.keyEnergy
    add_child(key)

    rim.light_color = Color(cfg.accent)
    rim.light_energy = cfg.rimEnergy
    rim.rotation_degrees = Vector3(12, -112, 0)
    add_child(rim)

func _process(_delta):
    if not logo:
        return

    var t := clampf(frame / (4.0*cfg.fps-1.0), 0.0, 1.0)
    var ease := 1.0 - pow(1.0 - t, 3.0)
    if cfg.particles > 0 and not still:
        ease = smoothstep(0.08,0.94,t)
    logo.rotation_degrees = Vector3(-15.0*(1.0-ease), cfg.angle*(1.0-ease), 5.0*(1.0-ease))
    # Quintic dolly reaches zero velocity and acceleration before the reveal ends.
    var u:=clampf(t/.75,0.,1.)
    var travel:=u*u*u*(u*(6.*u-15.)+10.)
    camera.position.z = 8.0-cfg.dolly*(1.0-travel)
    if cfg.mist > 0 and mist_layer == null and not clear:
        setup_mist()
    if mist_layer != null:
        mist_layer.visible=cfg.mist > 0
    logo.position.y=-.38*(1.-smoothstep(.0,.74,t)) if cfg.mist > 0 else 0.
    if cfg.particles > 0 and not still:
        cloud.transform=logo.transform
        dust.set_shader_parameter("progress",t)
        cloud.visible=t<0.76
    var rig: int=cfg.rigs.find(cfg.lighting)
    var surface: int=cfg.materials.find("brand" if compare_svg else cfg.material)
    key.light_color=Color.WHITE
    if rig!=0:
        var sweep := smoothstep(.05,.92,t)
        key.rotation_degrees=Vector3(-32.,lerpf(58.,-42.,sweep),0.)
        key.light_energy=cfg.keyEnergy*cfg.intensity*.56
        rim.light_energy=cfg.rimEnergy*cfg.intensity*.64
        rim.rotation_degrees=Vector3(14.,lerpf(-124.,-78.,sweep),0.)
        if rig==2:
            key.light_color=Color("#b0d7ff")
        elif rig==3:
            key.light_energy*=.52
    else:
        rim.rotation_degrees=Vector3(12,-112,0)
        key.rotation_degrees=Vector3(-24.,lerpf(75.,-26.,smoothstep(.0,.93,t)),0.)
        key.light_energy=cfg.keyEnergy*cfg.intensity
        rim.light_energy=cfg.rimEnergy*cfg.intensity
    # Colors and effect amounts are read every frame: the editor changes them without a reload, and a render sets the same values each time.
    var accent := Color(cfg.accent)
    var base := Color(cfg.background)
    camera.environment.background_color=base
    rim.light_color=accent
    backdrop.set_shader_parameter("base",base)
    backdrop.set_shader_parameter("accent",accent)
    dust.set_shader_parameter("tint",accent)
    wall.visible=rig!=0 and not clear
    backdrop.set_shader_parameter("rig",rig)
    backdrop.set_shader_parameter("strength",cfg.intensity)
    backdrop.set_shader_parameter("progress",t)
    camera.environment.glow_enabled=surface==5
    camera.environment.glow_intensity=.85
    for finish in finishes:
        finish.set_shader_parameter("light_offset",Vector2(cfg.lightYaw/90.,cfg.lightPitch/90.))
        finish.set_shader_parameter("panel_width",cfg.softboxWidth)
        finish.set_shader_parameter("surface",surface)
        finish.set_shader_parameter("rig",rig)
        finish.set_shader_parameter("polish",cfg.polish)
        finish.set_shader_parameter("strength",cfg.intensity)
        finish.set_shader_parameter("base",base)
        finish.set_shader_parameter("accent",accent)
        finish.set_shader_parameter("amount",0.0 if compare_svg else cfg.iridescence)
        finish.set_shader_parameter("progress",t)
    if cfg.mist > 0:
        mist.set_shader_parameter("progress",t)
        mist.set_shader_parameter("amount",cfg.mist)
        mist.set_shader_parameter("tint",accent)
        key.light_energy=cfg.keyEnergy*cfg.intensity*(.78+.22*smoothstep(.0,.65,t))
        key.rotation_degrees.y=lerpf(24.,-32.,smoothstep(.0,.85,t))
    # Apply offsets after all animated rigs, including the mist override.
    key.rotation_degrees+=Vector3(cfg.lightPitch,cfg.lightYaw,0.)
    studio.update(t,logo)
    if not cfg.edit:
        RenderingServer.force_draw(false)
        frame += 1

# Put the logo and the cloud of the folder in cfg in place of the ones on stage, keeping the camera, lights and every setting.
func swap_mesh():
    var doc := GLTFDocument.new()
    var state := GLTFState.new()
    if doc.append_from_file(cfg.get("folder","res://")+"logo.glb", state) != OK:
        push_error("Could not import logo.glb")
        return false
    var next = doc.generate_scene(state)
    remove_child(logo)
    logo.queue_free()
    logo = next
    add_child(logo)
    finishes.clear()
    setup_finish()
    if cloud != null:
        cloud.queue_free()
        cloud = null
    if cfg.particles > 0 and not still:
        setup_cloud()
    refresh_environment()
    return true

func refresh_environment():
    studio.restore()
    studio=preload("res://studio_lighting.gd").new()
    studio.setup(self,camera,camera.environment,logo,cfg.studio)
